import { getApiFieldErrors } from "./api";
import {
  QUANTITY_UNITS,
  type CreateCollectionRequestItem,
  type CreateCollectionRequestPayload,
  type QuantityUnit,
} from "./customer-api";
import { UPLOAD_MAX_BYTES } from "./upload-api";

export const MAX_REQUEST_ITEMS = 20;
export const MAX_ITEM_DESCRIPTION_LENGTH = 500;

// Only raster images are accepted as optional waste photos. PDFs remain valid
// for the documents area but are not waste images.
export const WASTE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export const REQUEST_FORM_FIELDS = [
  "serviceArea",
  "wasteDetails",
  "pickupAddress",
  "preferredPickupDate",
  "preferredPickupTime",
  "additionalNotes",
] as const;

export type RequestFormField = (typeof REQUEST_FORM_FIELDS)[number];

export type RequestItemField =
  | "wasteCategory"
  | "quantity"
  | "unit"
  | "description"
  | "image";

export type RequestFieldKey =
  | RequestFormField
  | "items"
  | `items.${number}.${RequestItemField}`;

export type RequestFieldErrors = Partial<Record<RequestFieldKey, string>>;

export interface RequestItemFormValue {
  wasteCategory: string;
  quantity: string;
  unit: string;
  description: string;
  // Local file selected by the customer; uploaded only when the request is submitted.
  imageFile: File | null;
  // Object URL used for the local preview. Revoked when replaced/removed/unmounted.
  imagePreviewUrl: string | null;
}

export interface RequestFormValues {
  items: RequestItemFormValue[];
  serviceArea: string;
  wasteDetails: string;
  pickupAddress: string;
  preferredPickupDate: string;
  preferredPickupTime: string;
  additionalNotes: string;
}

export const createEmptyRequestItem = (): RequestItemFormValue => ({
  wasteCategory: "",
  quantity: "",
  unit: "kg",
  description: "",
  imageFile: null,
  imagePreviewUrl: null,
});

export const createEmptyRequestForm = (): RequestFormValues => ({
  // Start with zero selected categories; rows are only added when the customer
  // explicitly selects a category.
  items: [],
  serviceArea: "",
  wasteDetails: "",
  pickupAddress: "",
  preferredPickupDate: "",
  preferredPickupTime: "",
  additionalNotes: "",
});

// Kept for callers that only need a read-only initial reference. Prefer
// createEmptyRequestForm() when resetting a form so each row list is fresh.
export const EMPTY_REQUEST_FORM: RequestFormValues = createEmptyRequestForm();

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
// Backend interprets preferred pickup date/time in Asia/Dhaka (UTC+06:00, no DST).
const DHAKA_UTC_OFFSET = "+06:00";

export const getTodayInDhaka = (now: Date = new Date()): string => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
};

export const isPreferredPickupInPast = (
  dateStr: string,
  timeStr: string,
  nowMs: number = Date.now(),
): boolean => {
  if (!DATE_PATTERN.test(dateStr) || !TIME_PATTERN.test(timeStr)) return false;
  const instantMs = Date.parse(`${dateStr}T${timeStr}:00${DHAKA_UTC_OFFSET}`);
  return Number.isFinite(instantMs) && instantMs < nowMs;
};

const isQuantityUnit = (value: string): value is QuantityUnit =>
  (QUANTITY_UNITS as readonly string[]).includes(value);

const isWasteImageType = (value: string): boolean =>
  (WASTE_IMAGE_TYPES as readonly string[]).includes(value);

const validateItem = (
  item: RequestItemFormValue,
  index: number,
  errors: RequestFieldErrors,
) => {
  const categoryId = item.wasteCategory.trim();
  const quantity = Number(item.quantity.trim());

  if (!OBJECT_ID_PATTERN.test(categoryId)) {
    errors[`items.${index}.wasteCategory`] = "Select a valid waste category.";
  }

  if (
    !Number.isFinite(quantity) ||
    quantity < 0.01 ||
    quantity > Number.MAX_SAFE_INTEGER
  ) {
    errors[`items.${index}.quantity`] = "Enter an estimated weight of 0.01 or greater.";
  }

  if (!isQuantityUnit(item.unit)) {
    errors[`items.${index}.unit`] = "Select a supported unit.";
  }

  if (item.description.trim().length > MAX_ITEM_DESCRIPTION_LENGTH) {
    errors[`items.${index}.description`] =
      `Description cannot exceed ${MAX_ITEM_DESCRIPTION_LENGTH} characters.`;
  }

  if (item.imageFile) {
    if (!isWasteImageType(item.imageFile.type)) {
      errors[`items.${index}.image`] = "Waste image must be a JPEG, PNG, or WebP file.";
    } else if (item.imageFile.size <= 0) {
      errors[`items.${index}.image`] = "Waste image file cannot be empty.";
    } else if (item.imageFile.size > UPLOAD_MAX_BYTES) {
      errors[`items.${index}.image`] = "Waste image must be 5 MiB or smaller.";
    }
  }
};

export interface ValidateRequestFormOptions {
  // Used when the customer leaves the general waste description empty so the
  // backend-required `wasteDetails` field is still meaningful and non-empty.
  wasteDetailsFallback?: string;
}

export const validateRequestForm = (
  values: RequestFormValues,
  options: ValidateRequestFormOptions = {},
): { errors: RequestFieldErrors; payload?: CreateCollectionRequestPayload } => {
  const errors: RequestFieldErrors = {};
  const items = values.items ?? [];

  if (items.length < 1) {
    errors.items = "Select at least one waste category.";
  } else if (items.length > MAX_REQUEST_ITEMS) {
    errors.items = `You can select up to ${MAX_REQUEST_ITEMS} waste categories.`;
  }

  const categoryRows = new Map<string, number[]>();

  items.forEach((item, index) => {
    validateItem(item, index, errors);
    const categoryId = item.wasteCategory.trim();
    if (OBJECT_ID_PATTERN.test(categoryId)) {
      const rows = categoryRows.get(categoryId) ?? [];
      rows.push(index);
      categoryRows.set(categoryId, rows);
    }
  });

  for (const rows of categoryRows.values()) {
    if (rows.length > 1) {
      for (const index of rows) {
        errors[`items.${index}.wasteCategory`] =
          "This category is already listed. Choose a different category.";
      }
    }
  }

  const serviceArea = values.serviceArea.trim();
  const wasteDetails =
    values.wasteDetails.trim() || options.wasteDetailsFallback?.trim() || "";
  const pickupAddress = values.pickupAddress.trim();
  const additionalNotes = values.additionalNotes.trim();

  if (!OBJECT_ID_PATTERN.test(serviceArea)) {
    errors.serviceArea = "Select a valid service area.";
  }

  if (wasteDetails.length < 5 || wasteDetails.length > 2000) {
    errors.wasteDetails =
      "Describe the waste or add a category description (5 to 2000 characters).";
  }

  if (pickupAddress.length < 5 || pickupAddress.length > 500) {
    errors.pickupAddress = "Enter an address between 5 and 500 characters.";
  }

  if (!DATE_PATTERN.test(values.preferredPickupDate)) {
    errors.preferredPickupDate = "Select a valid pickup date.";
  } else {
    const parsedDate = new Date(`${values.preferredPickupDate}T00:00:00.000Z`);

    if (
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== values.preferredPickupDate
    ) {
      errors.preferredPickupDate = "Select a valid pickup date.";
    }
  }

  if (!TIME_PATTERN.test(values.preferredPickupTime)) {
    errors.preferredPickupTime = "Choose a time in HH:mm format.";
  } else if (!errors.preferredPickupDate && isPreferredPickupInPast(values.preferredPickupDate, values.preferredPickupTime)) {
    errors.preferredPickupTime = "Preferred pickup date and time cannot be in the past.";
  }

  if (additionalNotes.length > 2000) {
    errors.additionalNotes = "Additional instructions cannot exceed 2000 characters.";
  }

  if (Object.keys(errors).length > 0) {
    return { errors };
  }

  const payloadItems: CreateCollectionRequestItem[] = items.map((item) => {
    const description = item.description.trim();
    return {
      wasteCategory: item.wasteCategory.trim(),
      quantity: Number(item.quantity.trim()),
      unit: item.unit as QuantityUnit,
      ...(description ? { description } : {}),
    };
  });

  return {
    errors,
    payload: {
      // Send only `items`; the backend derives legacy fields from the first
      // item when they are omitted.
      items: payloadItems,
      serviceArea,
      wasteDetails,
      pickupAddress,
      preferredPickupDate: `${values.preferredPickupDate}T00:00:00.000Z`,
      preferredPickupTime: values.preferredPickupTime,
      ...(additionalNotes ? { additionalNotes } : {}),
    },
  };
};

export const mapApiFieldErrors = (error: unknown): RequestFieldErrors => {
  const apiErrors = getApiFieldErrors(error);
  const errors: RequestFieldErrors = {};

  for (const field of REQUEST_FORM_FIELDS) {
    if (apiErrors[field]) {
      errors[field] = apiErrors[field];
    }
  }

  if (apiErrors.items) {
    errors.items = apiErrors.items;
  }

  const itemPath = /^items\.(\d+)\.(wasteCategory|quantity|unit|description|imageUrl)$/;

  for (const [path, message] of Object.entries(apiErrors)) {
    const match = itemPath.exec(path);

    if (!match) {
      continue;
    }

    const index = Number(match[1]);
    const rawField = match[2];
    const field: RequestItemField =
      rawField === "imageUrl" ? "image" : (rawField as RequestItemField);
    errors[`items.${index}.${field}`] = message;
  }

  return errors;
};
