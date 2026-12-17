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
  EMPTY_REQUEST_FORM,
  mapApiFieldErrors,
  validateRequestForm,
  type RequestFieldErrors,
  type RequestFormField,
  type RequestFormValues,
} from "@/lib/collection-request-form";

const INPUT_CLASSES =
  "w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100";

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
  } = useCustomerResource("active-categories", loadCategories, isCustomer);
  const {
    state: serviceAreasState,
    refetch: refetchServiceAreas,
  } = useCustomerResource("active-service-areas", loadServiceAreas, isCustomer);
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

  const [values, setValues] = useState<RequestFormValues>(EMPTY_REQUEST_FORM);
  const [fieldErrors, setFieldErrors] = useState<RequestFieldErrors>({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [createdRequest, setCreatedRequest] =
    useState<CollectionRequest | null>(null);

  const setField = (field: RequestFormField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  };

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
      setValues(EMPTY_REQUEST_FORM);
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
              className="rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800"
            >
              Retry
            </button>
          }
        />
      </DashboardShell>
    );
  }

  if (serviceAreas.length === 0) {
    return (
      <DashboardShell
        title="New collection request"
        description="Tell us what needs to be collected and when."
      >
        <EmptyState
          title="No service areas available"
          description="There are no active service areas right now. Please try again later."
          action={
            <button
              type="button"
              onClick={() => void refetchServiceAreas()}
              className="rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800"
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
              className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800"
            >
              View request
            </Link>

            <button
              type="button"
              onClick={() => setCreatedRequest(null)}
              className="rounded-lg border border-green-300 bg-white px-4 py-2 text-sm font-semibold text-green-700 hover:bg-green-100"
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
        <div>
          <label
            htmlFor="wasteCategory"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Waste category <span className="text-red-600">*</span>
          </label>

          <select
            id="wasteCategory"
            name="wasteCategory"
            value={values.wasteCategory}
            onChange={(event) => setField("wasteCategory", event.target.value)}
            aria-invalid={Boolean(fieldErrors.wasteCategory)}
            aria-describedby={
              fieldErrors.wasteCategory ? "wasteCategory-error" : undefined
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

          <FieldError id="wasteCategory-error" message={fieldErrors.wasteCategory} />
        </div>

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

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label
              htmlFor="quantity"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Quantity <span className="text-red-600">*</span>
            </label>

            <input
              id="quantity"
              name="quantity"
              type="number"
              min="0.01"
              step="any"
              value={values.quantity}
              onChange={(event) => setField("quantity", event.target.value)}
              placeholder="2"
              aria-invalid={Boolean(fieldErrors.quantity)}
              aria-describedby={fieldErrors.quantity ? "quantity-error" : undefined}
              className={INPUT_CLASSES}
            />

            <FieldError id="quantity-error" message={fieldErrors.quantity} />
          </div>

          <div>
            <label
              htmlFor="unit"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Unit <span className="text-red-600">*</span>
            </label>

            <select
              id="unit"
              name="unit"
              value={values.unit}
              onChange={(event) => setField("unit", event.target.value)}
              aria-invalid={Boolean(fieldErrors.unit)}
              aria-describedby={fieldErrors.unit ? "unit-error" : undefined}
              className={INPUT_CLASSES}
            >
              {QUANTITY_UNITS.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </select>

            <FieldError id="unit-error" message={fieldErrors.unit} />
          </div>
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
            className="rounded-lg bg-green-700 px-6 py-3 font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Creating request..." : "Create collection request"}
          </button>

          <Link
            href="/dashboard/requests"
            className="rounded-lg border border-gray-300 px-6 py-3 font-semibold text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </Link>
        </div>
      </form>
    </DashboardShell>
  );
}
