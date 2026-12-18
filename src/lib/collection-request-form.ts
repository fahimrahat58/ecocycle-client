import { getApiFieldErrors } from "./api";
import {
  QUANTITY_UNITS,
  type CreateCollectionRequestItem,
  type CreateCollectionRequestPayload,
  type QuantityUnit,
} from "./customer-api";

export const MAX_REQUEST_ITEMS = 20;

export const REQUEST_FORM_FIELDS = [
  "serviceArea",
  "wasteDetails",
  "pickupAddress",
  "preferredPickupDate",
  "preferredPickupTime",
  "additionalNotes",
] as const;

export type RequestFormField = (typeof REQUEST_FORM_FIELDS)[number];

export type RequestItemField = "wasteCategory" | "quantity" | "unit";

export type RequestFieldKey =
  | RequestFormField
  | "items"
  | `items.${number}.${RequestItemField}`;

export type RequestFieldErrors = Partial<Record<RequestFieldKey, string>>;

export interface RequestItemFormValue {
  wasteCategory: string;
  quantity: string;
  unit: string;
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
});

export const createEmptyRequestForm = (): RequestFormValues => ({
  items: [createEmptyRequestItem()],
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

const isQuantityUnit = (value: string): value is QuantityUnit =>
  (QUANTITY_UNITS as readonly string[]).includes(value);

export const validateRequestForm = (
  values: RequestFormValues,
): { errors: RequestFieldErrors; payload?: CreateCollectionRequestPayload } => {
  const errors: RequestFieldErrors = {};
  const items = values.items ?? [];

  if (items.length < 1) {
    errors.items = "Add at least one waste category.";
  } else if (items.length > MAX_REQUEST_ITEMS) {
    errors.items = `You can add up to ${MAX_REQUEST_ITEMS} waste categories.`;
  }

  const categoryRows = new Map<string, number[]>();

  items.forEach((item, index) => {
    const categoryId = item.wasteCategory.trim();
    const quantity = Number(item.quantity.trim());

    if (!OBJECT_ID_PATTERN.test(categoryId)) {
      errors[`items.${index}.wasteCategory`] = "Select a valid waste category.";
    } else {
      const rows = categoryRows.get(categoryId) ?? [];
      rows.push(index);
      categoryRows.set(categoryId, rows);
    }

    if (
      !Number.isFinite(quantity) ||
      quantity <= 0.01 ||
      quantity > Number.MAX_SAFE_INTEGER
    ) {
      errors[`items.${index}.quantity`] = "Enter a quantity greater than 0.01.";
    }

    if (!isQuantityUnit(item.unit)) {
      errors[`items.${index}.unit`] = "Select a supported unit.";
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
  const wasteDetails = values.wasteDetails.trim();
  const pickupAddress = values.pickupAddress.trim();
  const additionalNotes = values.additionalNotes.trim();

  if (!OBJECT_ID_PATTERN.test(serviceArea)) {
    errors.serviceArea = "Select a valid service area.";
  }

  if (wasteDetails.length < 5 || wasteDetails.length > 2000) {
    errors.wasteDetails = "Enter a description between 5 and 2000 characters.";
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
  }

  if (additionalNotes.length > 2000) {
    errors.additionalNotes = "Additional notes cannot exceed 2000 characters.";
  }

  if (Object.keys(errors).length > 0) {
    return { errors };
  }

  const payloadItems: CreateCollectionRequestItem[] = items.map((item) => ({
    wasteCategory: item.wasteCategory.trim(),
    quantity: Number(item.quantity.trim()),
    unit: item.unit as QuantityUnit,
  }));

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

  const itemPath = /^items\.(\d+)\.(wasteCategory|quantity|unit)$/;

  for (const [path, message] of Object.entries(apiErrors)) {
    const match = itemPath.exec(path);

    if (!match) {
      continue;
    }

    const index = Number(match[1]);
    const field = match[2] as RequestItemField;
    errors[`items.${index}.${field}`] = message;
  }

  return errors;
};
