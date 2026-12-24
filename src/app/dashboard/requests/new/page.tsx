"use client";

import { FormEvent, useCallback, useState } from "react";
import Link from "next/link";
import DashboardShell from "@/components/customer/dashboard-shell";
import { EmptyState, ErrorState, FieldError } from "@/components/customer/feedback";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getApiMessage } from "@/lib/api";
import {
  createCustomerRequest,
  listActiveCategories,
  listActiveServiceAreas,
  QUANTITY_UNITS,
  type CollectionRequest,
} from "@/lib/customer-api";
import {
  createEmptyRequestForm,
  createEmptyRequestItem,
  mapApiFieldErrors,
  MAX_REQUEST_ITEMS,
  validateRequestForm,
  type RequestFieldErrors,
  type RequestFormField,
  type RequestItemField,
  type RequestFormValues,
} from "@/lib/collection-request-form";
import { formatAmount } from "@/lib/request-display";

const INPUT_CLASSES =
  "w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]";

const safeImage = (url?: string) => {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? parsed.href
      : null;
  } catch {
    return null;
  }
};

export default function NewCollectionRequestPage() {
  const { call, isCustomer } = useCustomerApi();

  const loadCategories = useCallback(
    async () => listActiveCategories(call),
    [call],
  );
  const loadServiceAreas = useCallback(
    async () => listActiveServiceAreas(call),
    [call],
  );
  const {
    state: categoriesState,
    refetch: refetchCategories,
  } = useCustomerResource("active-categories", loadCategories, isCustomer, true);
  const {
    state: serviceAreasState,
    refetch: refetchServiceAreas,
  } = useCustomerResource("active-service-areas", loadServiceAreas, isCustomer, true);
  const categories =
    categoriesState.status === "success" ? categoriesState.data ?? [] : [];
  const serviceAreas =
    serviceAreasState.status === "success" ? serviceAreasState.data ?? [] : [];
  const loadingCategories = categoriesState.status === "loading";
  const loadingServiceAreas = serviceAreasState.status === "loading";
  const categoriesError =
    categoriesState.status === "error" ? categoriesState.error ?? "" : "";
  const serviceAreasError =
    serviceAreasState.status === "error" ? serviceAreasState.error ?? "" : "";

  const [values, setValues] = useState<RequestFormValues>(createEmptyRequestForm);
  const [fieldErrors, setFieldErrors] = useState<RequestFieldErrors>({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [createdRequest, setCreatedRequest] =
    useState<CollectionRequest | null>(null);

  const setField = (field: RequestFormField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  };

  const clearItemErrors = () => {
    setFieldErrors((current) => {
      const next: RequestFieldErrors = {};

      for (const [key, message] of Object.entries(current)) {
        if (!key.startsWith("items")) {
          next[key as RequestFormField] = message;
        }
      }

      return next;
    });
  };

  const setItemField = (
    index: number,
    field: RequestItemField,
    value: string,
  ) => {
    setValues((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    }));
    clearItemErrors();
  };

  const addItem = () => {
    if (values.items.length >= MAX_REQUEST_ITEMS) {
      return;
    }

    setValues((current) => ({
      ...current,
      items: [...current.items, createEmptyRequestItem()],
    }));
    clearItemErrors();
  };

  const removeItem = (index: number) => {
    if (values.items.length <= 1) {
      return;
    }

    setValues((current) => ({
      ...current,
      items: current.items.filter((_, itemIndex) => itemIndex !== index),
    }));
    clearItemErrors();
  };

  const itemError = (index: number, field: RequestItemField) =>
    fieldErrors[`items.${index}.${field}`];

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (submitting) {
      return;
    }

    setError("");
    setFieldErrors({});
    setCreatedRequest(null);

    const validation = validateRequestForm(values);

    if (!validation.payload) {
      setFieldErrors(validation.errors);
      setError("Please correct the highlighted fields.");
      return;
    }

    setSubmitting(true);

    try {
      const request = await createCustomerRequest(call, validation.payload);
      setCreatedRequest(request);
      setValues(createEmptyRequestForm());
    } catch (caught) {
      setError(getApiMessage(caught));
      setFieldErrors(mapApiFieldErrors(caught));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingCategories || loadingServiceAreas) {
    return (
      <DashboardShell
        title="New collection request"
        description="Tell us what needs to be collected and when."
      >
        <div role="status" className="rounded-2xl border bg-white p-6 shadow-sm">
          <p className="text-gray-600">
            {loadingCategories ? "Loading waste categories..." : "Loading service areas..."}
          </p>
        </div>
      </DashboardShell>
    );
  }

  if (categoriesError) {
    return (
      <DashboardShell
        title="New collection request"
        description="Tell us what needs to be collected and when."
      >
        <ErrorState
          message={categoriesError}
          onRetry={() => void refetchCategories()}
        />
      </DashboardShell>
    );
  }

  if (serviceAreasError) {
    return (
      <DashboardShell
        title="New collection request"
        description="Tell us what needs to be collected and when."
      >
        <ErrorState
          message={serviceAreasError}
          onRetry={() => void refetchServiceAreas()}
        />
      </DashboardShell>
    );
  }

  if (categories.length === 0) {
    return (
      <DashboardShell
        title="New collection request"
        description="Tell us what needs to be collected and when."
      >
        <EmptyState
          title="No categories available"
          description="There are no active waste categories right now. Please try again later."
          action={
            <button
              type="button"
              onClick={() => void refetchCategories()}
              className="rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]"
            >
              Retry
            </button>
          }
        />
      </DashboardShell>
    );
  }

  return (
    <DashboardShell
      title="New collection request"
      description="Tell us what needs to be collected and when."
    >
      {createdRequest && (
        <div
          role="status"
          className="mb-6 rounded-2xl border border-green-200 bg-green-50 p-6 text-green-800"
        >
          <p className="font-semibold">Collection request created successfully.</p>
          <p className="mt-1 text-sm">
            Your request ID is <span className="font-mono">{createdRequest.id}</span>.
          </p>

          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href={`/dashboard/requests/${createdRequest.id}`}
              className="rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]"
            >
              View request
            </Link>

            <button
              type="button"
              onClick={() => setCreatedRequest(null)}
              className="rounded-lg border border-[var(--border)] bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]"
            >
              Create another
            </button>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="max-w-3xl space-y-6 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
      >
        <fieldset className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
          <legend className="px-1 text-sm font-semibold text-gray-900">
            Waste categories <span className="text-red-600">*</span>
          </legend>
          <p className="mt-1 text-xs text-gray-600">
            Add one row per category ({values.items.length}/{MAX_REQUEST_ITEMS}). Each
            category can only be listed once.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {categories.map((category) => {
              const image = safeImage(category.imageUrl);
              const hasPrice =
                typeof category.pricePerUnit === "number" &&
                Number.isFinite(category.pricePerUnit);

              return (
                <div
                  key={category.id}
                  className="flex gap-3 rounded-xl border border-gray-200 bg-white p-3"
                >
                  {image ? (
                    <img
                      src={image}
                      alt={`${category.name} category`}
                      className="h-14 w-14 shrink-0 rounded-lg border border-[var(--border)] object-cover"
                    />
                  ) : (
                    <div className="h-14 w-14 shrink-0 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-sm font-semibold text-[var(--foreground)]">
                        {category.name}
                      </p>
                      <p className="text-xs font-medium text-[var(--muted)]">
                        {hasPrice
                          ? `${formatAmount(category.pricePerUnit)} per unit`
                          : "Price not set"}
                      </p>
                    </div>
                    {category.acceptedWaste.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {category.acceptedWaste.map((item) => (
                          <span
                            key={item}
                            className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-700"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 space-y-4">
            {values.items.map((item, index) => {
              const selectedCategory = categories.find((category) => category.id === item.wasteCategory);
              const configuredPrice = selectedCategory?.pricePerUnit;
              const hasConfiguredPrice = typeof configuredPrice === "number" && Number.isFinite(configuredPrice);
              const qty = Number.parseFloat(item.quantity);
              const lineEstimate = hasConfiguredPrice && Number.isFinite(qty) && qty > 0 ? configuredPrice * qty : null;

              return (
                <div
                  key={index}
                  className="rounded-xl border border-gray-200 bg-white p-4"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[var(--foreground)]">
                      Item {index + 1}
                    </p>
                    <button
                      type="button"
                      onClick={() => removeItem(index)}
                      disabled={values.items.length === 1}
                      aria-label={`Remove item ${index + 1}`}
                      className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Remove
                    </button>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor={`item-wasteCategory-${index}`}
                        className="mb-1 block text-sm font-medium text-gray-700"
                      >
                        Category <span className="text-red-600">*</span>
                      </label>

                      <select
                        id={`item-wasteCategory-${index}`}
                        name={`items.${index}.wasteCategory`}
                        value={item.wasteCategory}
                        onChange={(event) =>
                          setItemField(index, "wasteCategory", event.target.value)
                        }
                        aria-invalid={Boolean(itemError(index, "wasteCategory"))}
                        aria-describedby={
                          itemError(index, "wasteCategory")
                            ? `item-wasteCategory-${index}-error`
                            : undefined
                        }
                        className={INPUT_CLASSES}
                      >
                        <option value="">Select a category</option>
                        {categories.map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.name}
                          </option>
                        ))}
                      </select>

                      <FieldError
                        id={`item-wasteCategory-${index}-error`}
                        message={itemError(index, "wasteCategory")}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`item-quantity-${index}`}
                        className="mb-1 block text-sm font-medium text-gray-700"
                      >
                        Quantity <span className="text-red-600">*</span>
                      </label>

                      <input
                        id={`item-quantity-${index}`}
                        name={`items.${index}.quantity`}
                        type="number"
                        min="0.01"
                        step="any"
                        value={item.quantity}
                        onChange={(event) =>
                          setItemField(index, "quantity", event.target.value)
                        }
                        placeholder="2"
                        aria-invalid={Boolean(itemError(index, "quantity"))}
                        aria-describedby={
                          itemError(index, "quantity")
                            ? `item-quantity-${index}-error`
                            : undefined
                        }
                        className={INPUT_CLASSES}
                      />

                      <FieldError
                        id={`item-quantity-${index}-error`}
                        message={itemError(index, "quantity")}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`item-unit-${index}`}
                        className="mb-1 block text-sm font-medium text-gray-700"
                      >
                        Unit <span className="text-red-600">*</span>
                      </label>

                      <select
                        id={`item-unit-${index}`}
                        name={`items.${index}.unit`}
                        value={item.unit}
                        onChange={(event) =>
                          setItemField(index, "unit", event.target.value)
                        }
                        aria-invalid={Boolean(itemError(index, "unit"))}
                        aria-describedby={
                          itemError(index, "unit")
                            ? `item-unit-${index}-error`
                            : undefined
                        }
                        className={INPUT_CLASSES}
                      >
                        {QUANTITY_UNITS.map((unit) => (
                          <option key={unit} value={unit}>
                            {unit}
                          </option>
                        ))}
                      </select>

                      <FieldError
                        id={`item-unit-${index}-error`}
                        message={itemError(index, "unit")}
                      />
                    </div>
                  </div>

                  <p className="mt-3 text-xs text-gray-500">
                    {hasConfiguredPrice ? `Configured price: ${formatAmount(configuredPrice)} per ${item.unit}. ` : ""}
                    Estimated line total: {formatAmount(lineEstimate)}. Staff confirms the final amount after collection.
                  </p>
                </div>
              );
            })}

          <div className="mt-5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-[var(--foreground)]">Estimated fee (requested quantity)</p>
                <p className="mt-1 text-xs text-[var(--muted)]">Uses current active category prices. The server revalidates categories/prices and stores a price snapshot; final payable amount is based on actual collected weight.</p>
              </div>
              <div className="sm:text-right">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Estimated total</p>
                <p className="mt-1 text-xl font-bold text-[var(--foreground)]">{(() => { const vals = values.items.map((it) => { const c = categories.find((x) => x.id === it.wasteCategory); const q = Number.parseFloat(it.quantity); return (typeof c?.pricePerUnit === "number" && Number.isFinite(q) && q > 0) ? c.pricePerUnit * q : null; }); return vals.some((v) => v === null) ? "Unavailable" : formatAmount(vals.reduce<number>((a, b) => a + (b ?? 0), 0)); })()}</p>
              </div>
            </div>
            <div className="mt-3 space-y-1 text-sm">
              {values.items.map((it, i) => { const c = categories.find((x) => x.id === it.wasteCategory); const q = Number.parseFloat(it.quantity); const line = (typeof c?.pricePerUnit === "number" && Number.isFinite(q) && q > 0) ? c.pricePerUnit * q : null; return <div key={`est-${i}`} className="flex items-center justify-between gap-3"><span className="text-gray-700">{c?.name ?? "Select category"}{Number.isFinite(q) && q > 0 ? ` · ${q} ${it.unit}` : ""}</span><span className="font-medium text-[var(--foreground)]">{formatAmount(line)}</span></div>; })}
            </div>
          </div>
          </div>

          <FieldError id="items-error" message={fieldErrors.items} />

          <button
            type="button"
            onClick={addItem}
            disabled={values.items.length >= MAX_REQUEST_ITEMS}
            className="mt-4 rounded-lg border border-green-300 bg-white px-4 py-2 text-sm font-semibold text-green-700 hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Add another category
          </button>
        </fieldset>

        <div>
          <label
            htmlFor="serviceArea"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Service area <span className="text-red-600">*</span>
          </label>

          <select
            id="serviceArea"
            name="serviceArea"
            value={values.serviceArea}
            onChange={(event) => setField("serviceArea", event.target.value)}
            aria-invalid={Boolean(fieldErrors.serviceArea)}
            aria-describedby={
              fieldErrors.serviceArea ? "serviceArea-error" : undefined
            }
            className={INPUT_CLASSES}
          >
            <option value="">Select a service area</option>
            {serviceAreas.map((area) => (
              <option key={area.id} value={area.id}>
                {area.name}{area.description ? ` (${area.description})` : ""}
              </option>
            ))}
          </select>

          <FieldError id="serviceArea-error" message={fieldErrors.serviceArea} />
          {serviceAreas.length === 0 && (
            <p
              role="status"
              className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"
            >
              There are no active service areas right now. Active categories are
              shown above, but a pickup cannot be submitted until a service area
              is available.{" "}
              <button
                type="button"
                onClick={() => void refetchServiceAreas()}
                className="font-semibold underline"
              >
                Retry
              </button>
            </p>
          )}
          <p className="mt-1 text-xs text-gray-500">
            Choose the active service area/city for pickup. Only active areas are listed.
          </p>
        </div>

        <div>
          <label
            htmlFor="wasteDetails"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Waste description <span className="text-red-600">*</span>
          </label>

          <textarea
            id="wasteDetails"
            name="wasteDetails"
            rows={4}
            value={values.wasteDetails}
            onChange={(event) => setField("wasteDetails", event.target.value)}
            placeholder="Describe the waste items and their condition"
            aria-invalid={Boolean(fieldErrors.wasteDetails)}
            aria-describedby={
              fieldErrors.wasteDetails ? "wasteDetails-error" : undefined
            }
            className={INPUT_CLASSES}
          />

          <FieldError id="wasteDetails-error" message={fieldErrors.wasteDetails} />
        </div>

        <div>
          <label
            htmlFor="pickupAddress"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Collection address <span className="text-red-600">*</span>
          </label>

          <input
            id="pickupAddress"
            name="pickupAddress"
            type="text"
            value={values.pickupAddress}
            onChange={(event) => setField("pickupAddress", event.target.value)}
            placeholder="Street address, city and postal code"
            aria-invalid={Boolean(fieldErrors.pickupAddress)}
            aria-describedby={
              fieldErrors.pickupAddress ? "pickupAddress-error" : undefined
            }
            className={INPUT_CLASSES}
          />

          <FieldError
            id="pickupAddress-error"
            message={fieldErrors.pickupAddress}
          />
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label
              htmlFor="preferredPickupDate"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Preferred pickup date <span className="text-red-600">*</span>
            </label>

            <input
              id="preferredPickupDate"
              name="preferredPickupDate"
              type="date"
              value={values.preferredPickupDate}
              onChange={(event) =>
                setField("preferredPickupDate", event.target.value)
              }
              aria-invalid={Boolean(fieldErrors.preferredPickupDate)}
              aria-describedby={
                fieldErrors.preferredPickupDate
                  ? "preferredPickupDate-error"
                  : undefined
              }
              className={INPUT_CLASSES}
            />

            <FieldError
              id="preferredPickupDate-error"
              message={fieldErrors.preferredPickupDate}
            />
          </div>

          <div>
            <label
              htmlFor="preferredPickupTime"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Preferred pickup time <span className="text-red-600">*</span>
            </label>

            <input
              id="preferredPickupTime"
              name="preferredPickupTime"
              type="time"
              value={values.preferredPickupTime}
              onChange={(event) =>
                setField("preferredPickupTime", event.target.value)
              }
              aria-invalid={Boolean(fieldErrors.preferredPickupTime)}
              aria-describedby={
                fieldErrors.preferredPickupTime
                  ? "preferredPickupTime-error"
                  : undefined
              }
              className={INPUT_CLASSES}
            />

            <FieldError
              id="preferredPickupTime-error"
              message={fieldErrors.preferredPickupTime}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="additionalNotes"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Additional notes
          </label>

          <textarea
            id="additionalNotes"
            name="additionalNotes"
            rows={3}
            value={values.additionalNotes}
            onChange={(event) => setField("additionalNotes", event.target.value)}
            placeholder="Anything the collection team should know"
            aria-invalid={Boolean(fieldErrors.additionalNotes)}
            aria-describedby={
              fieldErrors.additionalNotes ? "additionalNotes-error" : undefined
            }
            className={INPUT_CLASSES}
          />

          <FieldError
            id="additionalNotes-error"
            message={fieldErrors.additionalNotes}
          />
        </div>

        <p className="text-xs text-gray-500">
          Contact details are taken from your account. Collection status,
          pricing and payment status are set by EcoCycle staff.
        </p>

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[var(--primary)] px-6 py-3 font-semibold text-white hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Creating request..." : "Create collection request"}
          </button>

          <Link
            href="/dashboard/requests"
            className="rounded-lg border border-[var(--border)] bg-white px-6 py-3 font-semibold text-gray-700 hover:bg-[var(--surface-muted)]"
          >
            Cancel
          </Link>
        </div>
      </form>
    </DashboardShell>
  );
}
