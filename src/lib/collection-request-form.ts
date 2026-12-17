import { getApiFieldErrors } from "./api";
import {
  QUANTITY_UNITS,
  type CreateCollectionRequestPayload,
  type QuantityUnit,
} from "./customer-api";

export const REQUEST_FORM_FIELDS = [
  "wasteCategory",
  "serviceArea",
  "wasteDetails",
  "quantity",
  "unit",
  "pickupAddress",
  "preferredPickupDate",
  "preferredPickupTime",
  "additionalNotes",
] as const;

export type RequestFormField = (typeof REQUEST_FORM_FIELDS)[number];

export interface RequestFormValues {
  wasteCategory: string;
  serviceArea: string;
  wasteDetails: string;
  quantity: string;
  unit: string;
  pickupAddress: string;
  preferredPickupDate: string;
  preferredPickupTime: string;
  additionalNotes: string;
}

export type RequestFieldErrors = Partial<Record<RequestFormField, string>>;

export const EMPTY_REQUEST_FORM: RequestFormValues = {
  wasteCategory: "",
  serviceArea: "",
  wasteDetails: "",
  quantity: "",
  unit: "kg",
  pickupAddress: "",
  preferredPickupDate: "",
  preferredPickupTime: "",
  additionalNotes: "",
};

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const isQuantityUnit = (value: string): value is QuantityUnit =>
  (QUANTITY_UNITS as readonly string[]).includes(value);

export const validateRequestForm = (
  values: RequestFormValues,
): { errors: RequestFieldErrors; payload?: CreateCollectionRequestPayload } => {
  const errors: RequestFieldErrors = {};

  const wasteCategory = values.wasteCategory.trim();
  const serviceArea = values.serviceArea.trim();
  const wasteDetails = values.wasteDetails.trim();
  const quantity = Number(values.quantity.trim());
  const pickupAddress = values.pickupAddress.trim();
  const additionalNotes = values.additionalNotes.trim();

  if (!OBJECT_ID_PATTERN.test(wasteCategory)) {
    errors.wasteCategory = "Select a valid waste category.";
  }

  if (!OBJECT_ID_PATTERN.test(serviceArea)) {
    errors.serviceArea = "Select a valid service area.";
  }

  if (wasteDetails.length < 5 || wasteDetails.length > 2000) {
    errors.wasteDetails = "Enter a description between 5 and 2000 characters.";
  }

  if (
    !Number.isFinite(quantity) ||
    quantity <= 0.01 ||
    quantity > Number.MAX_SAFE_INTEGER
  ) {
    errors.quantity = "Enter a quantity greater than 0.01.";
  }

  if (!isQuantityUnit(values.unit)) {
    errors.unit = "Select a supported unit.";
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

  if (Object.keys(errors).length > 0 || !isQuantityUnit(values.unit)) {
    return { errors };
  }

  return {
    errors,
    payload: {
      wasteCategory,
      serviceArea,
      wasteDetails,
      quantity,
      unit: values.unit,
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

  return errors;
};
