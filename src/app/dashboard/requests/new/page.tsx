"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import DashboardShell from "@/components/customer/dashboard-shell";
import { EmptyState, ErrorState, FieldError, StatusBadge } from "@/components/customer/feedback";
import { SafeImage } from "@/components/ui/safe-image";
import { RequestFormSkeleton } from "@/components/ui/skeletons";
import { useToast } from "@/components/ui/toast";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Icons } from "@/components/ui/icons";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { refreshCustomerResourcesByPrefix, useCustomerResource } from "@/hooks/use-customer-resource";
import { getApiMessage } from "@/lib/api";
import {
  createCustomerRequest,
  listActiveCategories,
  listActiveServiceAreas,
  QUANTITY_UNITS,
  type ActiveCategory,
  type ActiveServiceArea,
  type CollectionRequest,
  type CreateCollectionRequestPayload,
} from "@/lib/customer-api";
import {
  createEmptyRequestForm,
  createEmptyRequestItem,
  getTodayInDhaka,
  mapApiFieldErrors,
  MAX_ITEM_DESCRIPTION_LENGTH,
  MAX_REQUEST_ITEMS,
  validateRequestForm,
  WASTE_IMAGE_TYPES,
  type RequestFieldErrors,
  type RequestFormField,
} from "@/lib/collection-request-form";
import {
  collectionStatusTone,
  formatAmount,
  formatCollectionStatus,
  formatDate,
  formatPaymentStatus,
  formatRequestNumber,
  paymentStatusTone,
} from "@/lib/request-display";
import { fileToBase64, uploadFile } from "@/lib/upload-api";

const INPUT_CLASSES =
  "w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]";

const STEPS = [
  { id: 1, label: "Create request", title: "Select waste categories", description: "Choose every category you need collected. You can select more than one." },
  { id: 2, label: "Quantities", title: "Estimated quantities", description: "Give us a rough weight so we can estimate your fee. The operator records the actual weight after collection." },
  { id: 3, label: "Pickup details", title: "Pickup information", description: "Tell us where and when the waste should be collected." },
  { id: 4, label: "Review & confirm", title: "Review and confirm your request", description: "Review every detail below. You must explicitly confirm before the request is submitted." },
] as const;

const PICKUP_FIELDS: RequestFormField[] = [
  "serviceArea",
  "wasteDetails",
  "pickupAddress",
  "preferredPickupDate",
  "preferredPickupTime",
  "additionalNotes",
];

const todayIso = () => getTodayInDhaka();

const filterErrorsForStep = (errors: RequestFieldErrors, stepId: number): RequestFieldErrors => {
  const filtered: RequestFieldErrors = {};
  for (const [key, message] of Object.entries(errors)) {
    if (!message) continue;
    if (stepId === 1 && (key === "items" || /^items\.\d+\.wasteCategory$/.test(key))) {
      filtered[key as keyof RequestFieldErrors] = message;
    } else if (stepId === 2 && (key === "items" || /^items\.\d+\.(quantity|unit|description|image)$/.test(key))) {
      filtered[key as keyof RequestFieldErrors] = message;
    } else if (stepId === 3 && (PICKUP_FIELDS as string[]).includes(key)) {
      filtered[key as keyof RequestFieldErrors] = message;
    }
  }
  return filtered;
};

export default function NewCollectionRequestPage() {
  const { call, isCustomer } = useCustomerApi();
  const toast = useToast();
  const confirm = useConfirm();

  const loadCategories = useCallback(async () => listActiveCategories(call), [call]);
  const loadServiceAreas = useCallback(async () => listActiveServiceAreas(call), [call]);
  const {
    state: categoriesState,
    refetch: refetchCategories,
    setData: setCategoriesData,
  } = useCustomerResource("active-categories", loadCategories, isCustomer, true);
  const {
    state: serviceAreasState,
    refetch: refetchServiceAreas,
    setData: setServiceAreasData,
  } = useCustomerResource("active-service-areas", loadServiceAreas, isCustomer, true);

  const categories = useMemo<ActiveCategory[]>(
    () => (categoriesState.status === "success" ? categoriesState.data ?? [] : []),
    [categoriesState],
  );
  const serviceAreas = useMemo<ActiveServiceArea[]>(
    () => (serviceAreasState.status === "success" ? serviceAreasState.data ?? [] : []),
    [serviceAreasState],
  );
  const loadingCategories = categoriesState.status === "loading";
  const loadingServiceAreas = serviceAreasState.status === "loading";
  const categoriesError = categoriesState.status === "error" ? categoriesState.error ?? "" : "";
  const serviceAreasError = serviceAreasState.status === "error" ? serviceAreasState.error ?? "" : "";

  const [step, setStep] = useState(1);
  const stepRef = useRef(step);
  const [values, setValues] = useState(createEmptyRequestForm);
  const [fieldErrors, setFieldErrors] = useState<RequestFieldErrors>({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [reviewConfirmed, setReviewConfirmed] = useState(false);
  const [createdRequest, setCreatedRequest] = useState<CollectionRequest | null>(null);
  const submittingRef = useRef(false);

  // Keep a synchronous ref so rapid clicks always validate/advance from the
  // latest step instead of a stale render closure.
  const applyStep = (next: number) => {
    const clamped = Math.min(STEPS.length, Math.max(1, next));
    // Leaving the review step invalidates explicit confirmation.
    if (stepRef.current === 4 && clamped !== 4) {
      setReviewConfirmed(false);
    }
    stepRef.current = clamped;
    setStep(clamped);
  };

  // Track preview object URLs so they can be revoked on unmount.
  const valuesRef = useRef(values);
  useEffect(() => {
    valuesRef.current = values;
  }, [values]);
  useEffect(
    () => () => {
      valuesRef.current.items.forEach((item) => {
        if (item.imagePreviewUrl) URL.revokeObjectURL(item.imagePreviewUrl);
      });
    },
    [],
  );

  const selectedIds = useMemo(() => new Set(values.items.map((item) => item.wasteCategory)), [values.items]);
  const selectedCount = values.items.length;
  const atMaxCategories = selectedCount >= MAX_REQUEST_ITEMS;

  const estimate = useMemo(() => {
    const lines = values.items.map((item) => {
      const category = categories.find((c) => c.id === item.wasteCategory);
      const price =
        typeof category?.pricePerUnit === "number" && Number.isFinite(category.pricePerUnit)
          ? category.pricePerUnit
          : null;
      const quantity = Number.parseFloat(item.quantity);
      const lineTotal =
        price !== null && Number.isFinite(quantity) && quantity > 0
          ? Math.round(price * quantity * 100) / 100
          : null;
      return { item, category, price, quantity, lineTotal };
    });
    const complete = lines.every((line) => line.lineTotal !== null);
    const total = Math.round(lines.reduce((sum, line) => sum + (line.lineTotal ?? 0), 0) * 100) / 100;
    const units = [...new Set(lines.map((line) => line.item.unit).filter(Boolean))];
    const totalQuantity = lines.reduce((sum, line) => (Number.isFinite(line.quantity) && line.quantity > 0 ? sum + line.quantity : sum), 0);
    const quantitySummary =
      units.length === 1 && totalQuantity > 0
        ? `${Number(totalQuantity.toFixed(3))} ${units[0]}`
        : units.length === 0
          ? "Unavailable"
          : "Mixed units";
    return { lines, complete, total, quantitySummary, currency: "USD" };
  }, [values.items, categories]);

  const serviceAreaName = useMemo(
    () => serviceAreas.find((area) => area.id === values.serviceArea)?.name ?? null,
    [serviceAreas, values.serviceArea],
  );

  // The backend requires `wasteDetails`. When the customer does not provide a
  // general description we derive it from the selected categories and their
  // optional descriptions so the stored field is always meaningful.
  const buildWasteDetails = useCallback(() => {
    const parts = values.items
      .map((item) => {
        const category = categories.find((c) => c.id === item.wasteCategory);
        const name = category?.name ?? "Waste";
        const description = item.description.trim();
        return description ? `${name}: ${description}` : name;
      })
      .filter(Boolean);
    const summary = parts.join("; ");
    const combined = summary.length >= 5 ? summary : `Waste collection request: ${summary || "selected categories"}`;
    return combined.slice(0, 2000);
  }, [values.items, categories]);

  const clearItemErrors = () => {
    setFieldErrors((current) => {
      const next: RequestFieldErrors = {};
      for (const [key, message] of Object.entries(current)) {
        if (!key.startsWith("items")) next[key as keyof RequestFieldErrors] = message;
      }
      return next;
    });
  };

  const toggleCategory = (categoryId: string) => {
    // Derive everything from the latest state inside the updater so rapid
    // select/deselect clicks cannot duplicate or drop rows.
    setValues((current) => {
      const existing = current.items.find((item) => item.wasteCategory === categoryId);
      if (existing) {
        if (existing.imagePreviewUrl) URL.revokeObjectURL(existing.imagePreviewUrl);
        return {
          ...current,
          items: current.items.filter((item) => item.wasteCategory !== categoryId),
        };
      }
      if (current.items.length >= MAX_REQUEST_ITEMS) return current;
      return {
        ...current,
        items: [...current.items, { ...createEmptyRequestItem(), wasteCategory: categoryId }],
      };
    });
    clearItemErrors();
    setReviewConfirmed(false);
  };

  const setItemField = (
    index: number,
    field: "quantity" | "unit" | "description",
    value: string,
  ) => {
    setValues((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    }));
    clearItemErrors();
    setReviewConfirmed(false);
  };

  const setItemImage = (index: number, file: File | null) => {
    const previousPreview = values.items[index]?.imagePreviewUrl;
    if (previousPreview) URL.revokeObjectURL(previousPreview);
    const preview = file ? URL.createObjectURL(file) : null;
    setValues((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, imageFile: file, imagePreviewUrl: preview } : item,
      ),
    }));
    clearItemErrors();
    setReviewConfirmed(false);
  };

  const removeItem = (index: number) => {
    const removed = values.items[index];
    if (removed?.imagePreviewUrl) URL.revokeObjectURL(removed.imagePreviewUrl);
    setValues((current) => ({
      ...current,
      items: current.items.filter((_, itemIndex) => itemIndex !== index),
    }));
    clearItemErrors();
    setReviewConfirmed(false);
  };

  const setPickupField = (field: RequestFormField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setReviewConfirmed(false);
  };

  const itemError = (index: number, field: "wasteCategory" | "quantity" | "unit" | "description" | "image") =>
    fieldErrors[`items.${index}.${field}`];

  const scrollTop = () => {
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const validateStep = (stepId: number): boolean => {
    const validation = validateRequestForm(values, { wasteDetailsFallback: buildWasteDetails() });
    if (validation.payload) return true;
    const stepErrors = filterErrorsForStep(validation.errors, stepId);
    if (Object.keys(stepErrors).length === 0) return true;
    setFieldErrors(stepErrors);
    return false;
  };

  const goNext = () => {
    const currentStep = stepRef.current;
    if (currentStep >= STEPS.length) return;
    if (!validateStep(currentStep)) return;
    setFieldErrors({});
    applyStep(currentStep + 1);
    scrollTop();
  };

  const goBack = () => {
    setFieldErrors({});
    setError("");
    applyStep(stepRef.current - 1);
    scrollTop();
  };

  const goToStep = (target: number) => {
    if (target >= stepRef.current) return;
    setFieldErrors({});
    setError("");
    applyStep(target);
    scrollTop();
  };

  const resetForm = () => {
    values.items.forEach((item) => {
      if (item.imagePreviewUrl) URL.revokeObjectURL(item.imagePreviewUrl);
    });
    setValues(createEmptyRequestForm());
    setFieldErrors({});
    setError("");
    setReviewConfirmed(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) return;

    // Submitting before the review step (for example pressing Enter in an
    // input) advances the wizard instead of sending an incomplete request.
    if (stepRef.current < STEPS.length) {
      goNext();
      return;
    }

    // The review step requires an explicit confirmation before any API call.
    if (!reviewConfirmed) {
      setError("Please confirm that the request details are correct before submitting.");
      scrollTop();
      return;
    }

    setError("");
    setFieldErrors({});

    const validation = validateRequestForm(values, { wasteDetailsFallback: buildWasteDetails() });
    if (!validation.payload || !validation.payload.items) {
      setFieldErrors(validation.errors);
      setError("Please correct the highlighted fields before submitting.");
      setReviewConfirmed(false);
      for (const candidate of [1, 2, 3]) {
        if (Object.keys(filterErrorsForStep(validation.errors, candidate)).length > 0) {
          applyStep(candidate);
          break;
        }
      }
      scrollTop();
      return;
    }

    const payload = validation.payload;
    const payloadItems = payload.items ?? [];
    const requestSummary = payloadItems
      .map((item, index) => {
        const name = categories.find((category) => category.id === item.wasteCategory)?.name ?? `Category ${index + 1}`;
        return `${name} (${item.quantity} ${item.unit})`;
      })
      .join(", ");

    const confirmed = await confirm({
      title: "Confirm collection request?",
      description: `Submit this collection request now? Categories: ${requestSummary}. Pickup: ${serviceAreaName ?? "selected area"}, ${values.preferredPickupDate || "selected date"} ${values.preferredPickupTime || ""}. The backend will calculate the final estimate using current admin-defined prices.`,
      confirmLabel: "Confirm & submit",
      cancelLabel: "Go back",
      tone: "warning",
    });
    if (!confirmed) return;

    submittingRef.current = true;
    setSubmitting(true);
    try {
      // Re-check current category pricing/availability and service area status
      // before submission. The backend remains authoritative, but this prevents
      // silently submitting an outdated displayed estimate.
      const [freshCategories, freshServiceAreas] = await Promise.all([
        listActiveCategories(call),
        listActiveServiceAreas(call),
      ]);
      setCategoriesData(freshCategories);
      setServiceAreasData(freshServiceAreas);

      const freshCategoryMap = new Map(freshCategories.map((category) => [category.id, category]));
      const selectedServiceArea = freshServiceAreas.find((area) => area.id === payload.serviceArea);

      if (!selectedServiceArea) {
        setFieldErrors({ serviceArea: "The selected service area is no longer active. Please choose an active service area." });
        setError("The selected service area is no longer active. Review the updated details and confirm again.");
        setReviewConfirmed(false);
        applyStep(3);
        scrollTop();
        return;
      }

      const staleCategoryIssues: string[] = [];
      const nextFieldErrors: RequestFieldErrors = {};
      payloadItems.forEach((item, index) => {
        const fresh = freshCategoryMap.get(item.wasteCategory);
        const previous = categories.find((category) => category.id === item.wasteCategory);
        if (!fresh) {
          nextFieldErrors[`items.${index}.wasteCategory`] = "This category is no longer active. Remove it or choose another category.";
          staleCategoryIssues.push(`${previous?.name ?? "A selected category"} is no longer active.`);
          return;
        }
        const previousPrice = typeof previous?.pricePerUnit === "number" && Number.isFinite(previous.pricePerUnit) ? previous.pricePerUnit : null;
        const freshPrice = typeof fresh.pricePerUnit === "number" && Number.isFinite(fresh.pricePerUnit) ? fresh.pricePerUnit : null;
        if (previousPrice !== freshPrice) {
          staleCategoryIssues.push(
            `${fresh.name} price changed from ${previousPrice === null ? "unavailable" : formatAmount(previousPrice)} to ${freshPrice === null ? "unavailable" : formatAmount(freshPrice)} per unit.`,
          );
        }
      });

      if (staleCategoryIssues.length > 0) {
        setFieldErrors(nextFieldErrors);
        setError(
          `Pricing or availability changed before submission. The review was updated with the latest values. Please review and confirm again. ${staleCategoryIssues.join(" ")}`,
        );
        setReviewConfirmed(false);
        if (Object.keys(nextFieldErrors).some((key) => key.includes("wasteCategory"))) {
          applyStep(1);
        } else {
          applyStep(4);
        }
        scrollTop();
        return;
      }

      // Upload optional waste images first; the backend verifies each URL is an
      // image upload owned by this customer before linking it to the request.
      const payloadItemsWithImages = await Promise.all(
        payloadItems.map(async (item, index) => {
          const file = values.items[index]?.imageFile;
          if (!file) return item;
          const contentBase64 = await fileToBase64(file);
          const uploaded = await uploadFile(call, {
            fileName: file.name,
            mimeType: file.type,
            contentBase64,
          });
          if (!(WASTE_IMAGE_TYPES as readonly string[]).includes(uploaded.mimeType)) {
            throw new Error("Uploaded file is not a supported waste image type.");
          }
          return { ...item, imageUrl: uploaded.url };
        }),
      );

      const submitPayload: CreateCollectionRequestPayload = { ...payload, items: payloadItemsWithImages };
      const request = await createCustomerRequest(call, submitPayload);
      setCreatedRequest(request);
      resetForm();
      applyStep(1);
      scrollTop();
      // Refresh affected cached dashboards/lists so new request appears without manual reload.
      refreshCustomerResourcesByPrefix("customer-requests:");
      refreshCustomerResourcesByPrefix("customer-recent:");
      refreshCustomerResourcesByPrefix("customer-analytics:");
      refreshCustomerResourcesByPrefix("admin-requests:");
      refreshCustomerResourcesByPrefix("admin-analytics:");
      toast.success(
        "Collection request submitted",
        `Request ${request.requestNumber ?? formatRequestNumber(request.id)} is now awaiting review.`,
      );
    } catch (caught) {
      const message = getApiMessage(caught);
      const apiFieldErrors = mapApiFieldErrors(caught);
      setError(message);
      setFieldErrors(apiFieldErrors);
      setReviewConfirmed(false);
      toast.error("Could not submit request", message);
      for (const candidate of [1, 2, 3]) {
        if (Object.keys(filterErrorsForStep(apiFieldErrors, candidate)).length > 0) {
          applyStep(candidate);
          break;
        }
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (loadingCategories || loadingServiceAreas) {
    return (
      <DashboardShell title="New collection request" description="Tell us what needs to be collected and when.">
        <RequestFormSkeleton
          label={loadingCategories ? "Loading waste categories" : "Loading service areas"}
        />
      </DashboardShell>
    );
  }

  if (categoriesError) {
    return (
      <DashboardShell title="New collection request" description="Tell us what needs to be collected and when.">
        <ErrorState message={categoriesError} onRetry={() => void refetchCategories()} />
      </DashboardShell>
    );
  }

  if (serviceAreasError) {
    return (
      <DashboardShell title="New collection request" description="Tell us what needs to be collected and when.">
        <ErrorState message={serviceAreasError} onRetry={() => void refetchServiceAreas()} />
      </DashboardShell>
    );
  }

  if (categories.length === 0) {
    return (
      <DashboardShell title="New collection request" description="Tell us what needs to be collected and when.">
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

  if (createdRequest) {
    const requestNumber = createdRequest.requestNumber ?? formatRequestNumber(createdRequest.id);
    return (
      <DashboardShell
        title="Request submitted"
        description="Your collection request has been sent to the EcoCycle team for review."
        actions={
          <Link
            href="/dashboard"
            className="inline-flex items-center rounded-lg border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
          >
            Go to dashboard
          </Link>
        }
      >
        <div role="status" className="eco-card p-6 sm:p-8">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]">
            <Icons.checkCircle size={24} />
          </span>
          <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-[var(--primary)]">Success</p>
          <h2 className="mt-1 text-xl font-bold text-[var(--foreground)]">Request Submitted Successfully</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Your collection request was created only after your confirmation. Keep the request number for reference.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <StatusBadge
              label={formatCollectionStatus(createdRequest.collectionStatus)}
              tone={collectionStatusTone(createdRequest.collectionStatus)}
            />
            <StatusBadge
              label={formatPaymentStatus(createdRequest.paymentStatus)}
              tone={paymentStatusTone(createdRequest.paymentStatus)}
            />
          </div>

          <dl className="mt-6 grid gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Request number</dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-[var(--foreground)]">{requestNumber}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Request status</dt>
              <dd className="mt-1 text-sm font-semibold text-[var(--foreground)]">{formatCollectionStatus(createdRequest.collectionStatus)}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Estimated collection fee</dt>
              <dd className="mt-1 text-sm font-semibold text-[var(--foreground)]">{formatAmount(createdRequest.estimatedAmount)}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Selected categories</dt>
              <dd className="mt-1 text-sm text-[var(--foreground)]">
                {(createdRequest.items ?? []).length > 0
                  ? (createdRequest.items ?? []).map((item) => item.wasteCategory?.name ?? "Category").join(", ")
                  : createdRequest.wasteCategory?.name ?? "Selected category"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Preferred pickup</dt>
              <dd className="mt-1 text-sm text-[var(--foreground)]">
                {formatDate(createdRequest.preferredPickupDate)}, {createdRequest.preferredPickupTime}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Pickup address</dt>
              <dd className="mt-1 text-sm text-[var(--foreground)]">{createdRequest.pickupAddress}</dd>
            </div>
          </dl>

          <p className="mt-4 text-sm text-[var(--muted)]">
            The estimated fee is based on current admin-defined category pricing at submission time. The final fee is
            confirmed after actual collected weight is recorded. Payment status is{" "}
            <span className="font-medium">{formatPaymentStatus(createdRequest.paymentStatus).toLowerCase()}</span>.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={`/dashboard/requests/${createdRequest.id}`}
              className="rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]"
            >
              View request details
            </Link>
            <Link
              href="/dashboard"
              className="rounded-lg border border-[var(--border)] bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]"
            >
              Go to customer dashboard
            </Link>
            <button
              type="button"
              onClick={() => {
                setCreatedRequest(null);
                applyStep(1);
              }}
              className="rounded-lg border border-[var(--border)] bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]"
            >
              Create another request
            </button>
          </div>
        </div>
      </DashboardShell>
    );
  }

  const activeStep = STEPS.find((s) => s.id === step) ?? STEPS[0];
  const minPickupDate = todayIso();

  return (
    <DashboardShell
      title="New collection request"
      description="Tell us what needs to be collected and when."
    >
      <div className="max-w-4xl">
        {/* Progress indicator (required flow: Create Request -> Review -> Confirmation) */}
        <nav aria-label="Request progress" className="mb-6">
          <ol className="grid gap-3 sm:grid-cols-3">
            {[
              { id: 1, label: "Create request", detail: step < 4 ? `Step ${step} of 3` : "Completed" },
              { id: 2, label: "Review", detail: step === 4 ? "Confirm details" : step > 4 ? "Completed" : "Pending" },
              { id: 3, label: "Confirmation", detail: "After submission" },
            ].map((stage) => {
              const currentStage = step < 4 ? 1 : 2;
              const isCurrent = stage.id === currentStage;
              const isComplete = stage.id < currentStage;
              return (
                <li key={stage.id} className={`rounded-xl border px-4 py-3 ${isCurrent ? "border-[var(--primary)] bg-[var(--primary-soft)]" : isComplete ? "border-emerald-200 bg-emerald-50" : "border-[var(--border)] bg-white"}`}>
                  <div className="flex items-center gap-3">
                    <span className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${isCurrent ? "bg-[var(--primary)] text-white" : isComplete ? "bg-emerald-600 text-white" : "bg-[var(--surface-muted)] text-[var(--muted)]"}`}>
                      {isComplete ? <Icons.checkCircle size={14} /> : stage.id}
                    </span>
                    <div className="min-w-0">
                      <p className={`text-sm font-semibold ${isCurrent || isComplete ? "text-[var(--foreground)]" : "text-[var(--muted)]"}`}>{stage.label}</p>
                      <p className="text-xs text-[var(--muted)]">{stage.detail}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </nav>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-6 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
              Step {step} of {STEPS.length}
            </p>
            <h2 className="mt-1 text-lg font-semibold text-[var(--foreground)]">{activeStep.title}</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">{activeStep.description}</p>
          </div>

          {/* STEP 1: Select waste categories */}
          {step === 1 && (
            <fieldset>
              <legend className="sr-only">Waste categories</legend>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-gray-700">
                  {selectedCount} of {categories.length}{" "}
                  {categories.length === 1 ? "category" : "categories"} selected
                  {categories.length > MAX_REQUEST_ITEMS && (
                    <span className="ml-1 text-xs font-normal text-[var(--muted)]">
                      (up to {MAX_REQUEST_ITEMS} per request)
                    </span>
                  )}
                </p>
                {selectedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      values.items.forEach((item) => {
                        if (item.imagePreviewUrl) URL.revokeObjectURL(item.imagePreviewUrl);
                      });
                      setValues((current) => ({ ...current, items: [] }));
                      clearItemErrors();
                    }}
                    className="text-xs font-semibold text-[var(--primary)] hover:underline"
                  >
                    Clear selection
                  </button>
                )}
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {categories.map((category) => {
                  const selected = selectedIds.has(category.id);
                  const disabled = !selected && atMaxCategories;
                  const hasPrice =
                    typeof category.pricePerUnit === "number" && Number.isFinite(category.pricePerUnit);
                  return (
                    <label
                      key={category.id}
                      className={`flex cursor-pointer gap-3 rounded-xl border p-3 transition ${
                        selected
                          ? "border-[var(--primary)] bg-[var(--primary-soft)] ring-2 ring-[var(--ring)]"
                          : "border-gray-200 bg-white hover:border-gray-300"
                      } ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        disabled={disabled}
                        onChange={() => toggleCategory(category.id)}
                        className="mt-1 h-4 w-4 shrink-0 accent-[var(--primary)]"
                      />
                      <SafeImage
                        src={category.imageUrl}
                        alt=""
                        className="h-14 w-14 shrink-0 rounded-lg border border-[var(--border)] object-cover"
                        fallback={
                          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--primary)]">
                            <Icons.recycle size={18} />
                          </span>
                        }
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="text-sm font-semibold text-[var(--foreground)]">{category.name}</span>
                          <span className="text-xs font-medium text-[var(--muted)]">
                            {hasPrice ? `${formatAmount(category.pricePerUnit)} per unit` : "Price not set"}
                          </span>
                        </span>
                        {category.acceptedWaste.length > 0 && (
                          <span className="mt-2 flex flex-wrap gap-1">
                            {category.acceptedWaste.slice(0, 4).map((entry) => (
                              <span
                                key={entry}
                                className="rounded-full bg-white/70 px-2 py-0.5 text-[11px] text-gray-700"
                              >
                                {entry}
                              </span>
                            ))}
                            {category.acceptedWaste.length > 4 && (
                              <span className="rounded-full px-1 py-0.5 text-[11px] text-[var(--muted)]">
                                +{category.acceptedWaste.length - 4} more
                              </span>
                            )}
                          </span>
                        )}
                      </span>
                    </label>
                  );
                })}
              </div>

              {fieldErrors.items && (
                <p role="alert" className="mt-3 text-sm text-red-600">
                  {fieldErrors.items}
                </p>
              )}
            </fieldset>
          )}

          {/* STEP 2: Estimated quantities per category */}
          {step === 2 && (
            <div className="space-y-4">
              {fieldErrors.items && (
                <p role="alert" className="text-sm text-red-600">
                  {fieldErrors.items}
                </p>
              )}
              {values.items.length === 0 ? (
                <EmptyState
                  title="No categories selected"
                  description="Go back to step 1 and choose at least one waste category."
                  action={
                    <button
                      type="button"
                      onClick={() => applyStep(1)}
                      className="rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]"
                    >
                      Choose categories
                    </button>
                  }
                />
              ) : (
                values.items.map((item, index) => {
                  const category = categories.find((c) => c.id === item.wasteCategory);
                  const price = category?.pricePerUnit;
                  const hasPrice = typeof price === "number" && Number.isFinite(price);
                  const quantity = Number.parseFloat(item.quantity);
                  const lineTotal =
                    hasPrice && Number.isFinite(quantity) && quantity > 0
                      ? Math.round(price * quantity * 100) / 100
                      : null;

                  return (
                    <section
                      key={item.wasteCategory || index}
                      aria-label={`${category?.name ?? `Category ${index + 1}`} quantities`}
                      className="rounded-xl border border-gray-200 bg-white p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <SafeImage
                            src={category?.imageUrl ?? ""}
                            alt=""
                            className="h-12 w-12 shrink-0 rounded-lg border border-[var(--border)] object-cover"
                            fallback={
                              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--primary)]">
                                <Icons.recycle size={16} />
                              </span>
                            }
                          />
                          <div>
                            <p className="text-sm font-semibold text-[var(--foreground)]">
                              {category?.name ?? "Category"}
                            </p>
                            <p className="text-xs text-[var(--muted)]">
                              {hasPrice ? `${formatAmount(price)} per unit` : "Price not set by admin yet"}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(index)}
                          aria-label={`Remove ${category?.name ?? `item ${index + 1}`}`}
                          className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                        >
                          Remove
                        </button>
                      </div>

                      <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto]">
                        <div>
                          <label
                            htmlFor={`item-quantity-${index}`}
                            className="mb-1 block text-sm font-medium text-gray-700"
                          >
                            Estimated weight <span className="text-red-600">*</span>
                          </label>
                          <input
                            id={`item-quantity-${index}`}
                            name={`items.${index}.quantity`}
                            type="number"
                            min="0.01"
                            step="any"
                            inputMode="decimal"
                            value={item.quantity}
                            onChange={(event) => setItemField(index, "quantity", event.target.value)}
                            placeholder="e.g. 5"
                            aria-invalid={Boolean(itemError(index, "quantity"))}
                            aria-describedby={
                              itemError(index, "quantity") ? `item-quantity-${index}-error` : undefined
                            }
                            className={INPUT_CLASSES}
                          />
                          <FieldError
                            id={`item-quantity-${index}-error`}
                            message={itemError(index, "quantity")}
                          />
                        </div>
                        <div className="sm:w-32">
                          <label
                            htmlFor={`item-unit-${index}`}
                            className="mb-1 block text-sm font-medium text-gray-700"
                          >
                            Unit
                          </label>
                          <select
                            id={`item-unit-${index}`}
                            name={`items.${index}.unit`}
                            value={item.unit}
                            onChange={(event) => setItemField(index, "unit", event.target.value)}
                            aria-invalid={Boolean(itemError(index, "unit"))}
                            className={INPUT_CLASSES}
                          >
                            {QUANTITY_UNITS.map((unit) => (
                              <option key={unit} value={unit}>
                                {unit}
                              </option>
                            ))}
                          </select>
                          <FieldError id={`item-unit-${index}-error`} message={itemError(index, "unit")} />
                        </div>
                      </div>
                      <p className="mt-1 text-xs text-gray-500">
                        Enter kilograms for weight-based waste. This is only an estimate for pricing and
                        planning — the operator records the actual collected weight.
                      </p>

                      <div className="mt-4">
                        <label
                          htmlFor={`item-description-${index}`}
                          className="mb-1 block text-sm font-medium text-gray-700"
                        >
                          Description <span className="font-normal text-[var(--muted)]">(optional)</span>
                        </label>
                        <textarea
                          id={`item-description-${index}`}
                          name={`items.${index}.description`}
                          rows={2}
                          maxLength={MAX_ITEM_DESCRIPTION_LENGTH}
                          value={item.description}
                          onChange={(event) => setItemField(index, "description", event.target.value)}
                          placeholder="e.g. Clean cardboard boxes, flattened"
                          aria-invalid={Boolean(itemError(index, "description"))}
                          aria-describedby={
                            itemError(index, "description") ? `item-description-${index}-error` : undefined
                          }
                          className={INPUT_CLASSES}
                        />
                        <FieldError
                          id={`item-description-${index}-error`}
                          message={itemError(index, "description")}
                        />
                      </div>

                      <div className="mt-4">
                        <label
                          htmlFor={`item-image-${index}`}
                          className="mb-1 block text-sm font-medium text-gray-700"
                        >
                          Waste image <span className="font-normal text-[var(--muted)]">(optional)</span>
                        </label>
                        <input
                          id={`item-image-${index}`}
                          name={`items.${index}.image`}
                          type="file"
                          accept={WASTE_IMAGE_TYPES.join(",")}
                          onChange={(event: ChangeEvent<HTMLInputElement>) =>
                            setItemImage(index, event.target.files?.[0] ?? null)
                          }
                          aria-invalid={Boolean(itemError(index, "image"))}
                          aria-describedby={
                            itemError(index, "image") ? `item-image-${index}-error` : undefined
                          }
                          className={INPUT_CLASSES}
                        />
                        <p className="mt-1 text-xs text-[var(--muted)]">
                          JPEG, PNG, or WebP up to 5 MiB. Helps the operator identify the waste.
                        </p>
                        <FieldError id={`item-image-${index}-error`} message={itemError(index, "image")} />
                        {item.imagePreviewUrl && (
                          <div className="mt-3 flex items-center gap-3">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.imagePreviewUrl}
                              alt={`${category?.name ?? "Waste"} preview`}
                              className="h-20 w-20 rounded-lg border border-[var(--border)] object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setItemImage(index, null);
                                const input = document.getElementById(`item-image-${index}`) as HTMLInputElement | null;
                                if (input) input.value = "";
                              }}
                              className="rounded-lg border border-[var(--border)] bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-[var(--surface-muted)]"
                            >
                              Remove image
                            </button>
                          </div>
                        )}
                      </div>

                      <p className="mt-3 text-xs text-gray-500">
                        Estimated line total:{" "}
                        <span className="font-semibold text-[var(--foreground)]">
                          {lineTotal !== null ? formatAmount(lineTotal) : "Unavailable"}
                        </span>
                        . Staff confirms the final amount after collection.
                      </p>
                    </section>
                  );
                })
              )}
            </div>
          )}

          {/* STEP 3: Pickup information */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <label htmlFor="serviceArea" className="mb-1 block text-sm font-medium text-gray-700">
                  City or area <span className="text-red-600">*</span>
                </label>
                <select
                  id="serviceArea"
                  name="serviceArea"
                  value={values.serviceArea}
                  onChange={(event) => setPickupField("serviceArea", event.target.value)}
                  aria-invalid={Boolean(fieldErrors.serviceArea)}
                  aria-describedby={fieldErrors.serviceArea ? "serviceArea-error" : undefined}
                  className={INPUT_CLASSES}
                >
                  <option value="">Select a service area</option>
                  {serviceAreas.map((area) => (
                    <option key={area.id} value={area.id}>
                      {area.name}
                      {area.description ? ` (${area.description})` : ""}
                    </option>
                  ))}
                </select>
                <FieldError id="serviceArea-error" message={fieldErrors.serviceArea} />
                {serviceAreas.length === 0 && (
                  <p role="status" className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    There are no active service areas right now. A pickup cannot be submitted until a
                    service area is available.{" "}
                    <button type="button" onClick={() => void refetchServiceAreas()} className="font-semibold underline">
                      Retry
                    </button>
                  </p>
                )}
                <p className="mt-1 text-xs text-gray-500">Only active service areas managed by EcoCycle are listed.</p>
              </div>

              <div>
                <label htmlFor="pickupAddress" className="mb-1 block text-sm font-medium text-gray-700">
                  Pickup address <span className="text-red-600">*</span>
                </label>
                <input
                  id="pickupAddress"
                  name="pickupAddress"
                  type="text"
                  value={values.pickupAddress}
                  onChange={(event) => setPickupField("pickupAddress", event.target.value)}
                  placeholder="Street address, building, landmark"
                  aria-invalid={Boolean(fieldErrors.pickupAddress)}
                  aria-describedby={fieldErrors.pickupAddress ? "pickupAddress-error" : undefined}
                  className={INPUT_CLASSES}
                />
                <FieldError id="pickupAddress-error" message={fieldErrors.pickupAddress} />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="preferredPickupDate" className="mb-1 block text-sm font-medium text-gray-700">
                    Preferred pickup date <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="preferredPickupDate"
                    name="preferredPickupDate"
                    type="date"
                    min={minPickupDate}
                    value={values.preferredPickupDate}
                    onChange={(event) => setPickupField("preferredPickupDate", event.target.value)}
                    aria-invalid={Boolean(fieldErrors.preferredPickupDate)}
                    aria-describedby={
                      fieldErrors.preferredPickupDate ? "preferredPickupDate-error" : undefined
                    }
                    className={INPUT_CLASSES}
                  />
                  <FieldError id="preferredPickupDate-error" message={fieldErrors.preferredPickupDate} />
                </div>
                <div>
                  <label htmlFor="preferredPickupTime" className="mb-1 block text-sm font-medium text-gray-700">
                    Preferred time <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="preferredPickupTime"
                    name="preferredPickupTime"
                    type="time"
                    value={values.preferredPickupTime}
                    onChange={(event) => setPickupField("preferredPickupTime", event.target.value)}
                    aria-invalid={Boolean(fieldErrors.preferredPickupTime)}
                    aria-describedby={
                      fieldErrors.preferredPickupTime ? "preferredPickupTime-error" : undefined
                    }
                    className={INPUT_CLASSES}
                  />
                  <FieldError id="preferredPickupTime-error" message={fieldErrors.preferredPickupTime} />
                </div>
              </div>

              <div>
                <label htmlFor="additionalNotes" className="mb-1 block text-sm font-medium text-gray-700">
                  Additional instructions <span className="font-normal text-[var(--muted)]">(optional)</span>
                </label>
                <textarea
                  id="additionalNotes"
                  name="additionalNotes"
                  rows={3}
                  value={values.additionalNotes}
                  onChange={(event) => setPickupField("additionalNotes", event.target.value)}
                  placeholder="Gate code, parking notes, accessibility details..."
                  aria-invalid={Boolean(fieldErrors.additionalNotes)}
                  aria-describedby={fieldErrors.additionalNotes ? "additionalNotes-error" : undefined}
                  className={INPUT_CLASSES}
                />
                <FieldError id="additionalNotes-error" message={fieldErrors.additionalNotes} />
              </div>

              <FieldError id="wasteDetails-error" message={fieldErrors.wasteDetails} />
            </div>
          )}

          {/* STEP 4: Review & explicit confirmation */}
          {step === 4 && (
            <div className="space-y-5">
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <p className="font-semibold">Review before submitting</p>
                <p className="mt-1 text-amber-800">
                  Check every detail below. The request is created only after you explicitly confirm and submit it.
                  The server recalculates the estimate from the current admin-defined category prices.
                </p>
              </div>

              <section className="rounded-xl border border-[var(--border)] bg-white p-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-[var(--foreground)]">Request summary</h3>
                  <span className="rounded-full bg-[var(--surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--muted)]">
                    {values.items.length} {values.items.length === 1 ? "category" : "categories"}
                  </span>
                </div>
                <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Selected categories</dt>
                    <dd className="mt-1 text-sm font-semibold text-[var(--foreground)]">{values.items.length}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Total estimated quantity</dt>
                    <dd className="mt-1 text-sm font-semibold text-[var(--foreground)]">{estimate.quantitySummary}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Estimated total fee</dt>
                    <dd className="mt-1 text-sm font-semibold text-[var(--foreground)]">
                      {estimate.complete ? `${formatAmount(estimate.total)} ${estimate.currency}` : "Unavailable"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Pickup location</dt>
                    <dd className="mt-1 text-sm text-[var(--foreground)]">{serviceAreaName ?? "Not selected"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Preferred schedule</dt>
                    <dd className="mt-1 text-sm text-[var(--foreground)]">
                      {values.preferredPickupDate ? formatDate(values.preferredPickupDate) : "Not selected"}
                      {values.preferredPickupTime ? `, ${values.preferredPickupTime}` : ""}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--foreground)]">Selected waste categories</h3>
                    <p className="mt-1 text-xs text-[var(--muted)]">Category image, name, quantity, unit, current unit price, and estimated line fee.</p>
                  </div>
                  <button type="button" onClick={() => goToStep(1)} className="text-xs font-semibold text-[var(--primary)] hover:underline">
                    Edit categories
                  </button>
                </div>
                <ul className="mt-3 space-y-3">
                  {estimate.lines.map(({ item, category, price, quantity, lineTotal }, index) => (
                    <li key={`${item.wasteCategory}-${index}`} className="flex gap-3 rounded-lg border border-[var(--border)] bg-white p-3">
                      {item.imagePreviewUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.imagePreviewUrl}
                          alt={`${category?.name ?? "Waste"} preview`}
                          className="h-16 w-16 shrink-0 rounded-lg border border-[var(--border)] object-cover"
                        />
                      ) : (
                        <SafeImage
                          src={category?.imageUrl ?? ""}
                          alt=""
                          className="h-16 w-16 shrink-0 rounded-lg border border-[var(--border)] object-cover"
                          fallback={
                            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--primary)]">
                              <Icons.recycle size={18} />
                            </span>
                          }
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-[var(--foreground)]">{category?.name ?? "Category"}</p>
                            <p className="mt-1 text-xs text-[var(--muted)]">
                              Estimated quantity: {Number.isFinite(quantity) && quantity > 0 ? `${quantity} ${item.unit}` : "Not set"}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-[var(--muted)]">Estimated fee</p>
                            <p className="text-sm font-semibold text-[var(--foreground)]">
                              {lineTotal !== null ? formatAmount(lineTotal) : "Unavailable"}
                            </p>
                          </div>
                        </div>
                        <dl className="mt-2 grid gap-2 text-xs text-[var(--muted)] sm:grid-cols-3">
                          <div><dt className="font-medium text-gray-600">Unit</dt><dd className="mt-0.5">{item.unit}</dd></div>
                          <div><dt className="font-medium text-gray-600">Current unit price</dt><dd className="mt-0.5">{price !== null ? formatAmount(price) : "Unavailable"}</dd></div>
                          <div><dt className="font-medium text-gray-600">Line estimate</dt><dd className="mt-0.5">{lineTotal !== null ? formatAmount(lineTotal) : "Unavailable"}</dd></div>
                        </dl>
                        {item.description.trim() && (
                          <p className="mt-2 text-xs text-gray-700">Description: {item.description.trim()}</p>
                        )}
                        {item.imageFile && (
                          <p className="mt-1 text-xs text-[var(--primary)]">Waste image attached ({item.imageFile.name})</p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex justify-end">
                  <button type="button" onClick={() => goToStep(2)} className="text-xs font-semibold text-[var(--primary)] hover:underline">
                    Edit quantities
                  </button>
                </div>
              </section>

              <section className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-[var(--foreground)]">Pickup information</h3>
                  <button type="button" onClick={() => goToStep(3)} className="text-xs font-semibold text-[var(--primary)] hover:underline">
                    Edit pickup details
                  </button>
                </div>
                <dl className="mt-3 grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Pickup address</dt>
                    <dd className="mt-1 text-sm text-[var(--foreground)]">{values.pickupAddress || "Not provided"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">City / service area</dt>
                    <dd className="mt-1 text-sm text-[var(--foreground)]">{serviceAreaName ?? "Not selected"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Preferred collection date</dt>
                    <dd className="mt-1 text-sm text-[var(--foreground)]">
                      {values.preferredPickupDate ? formatDate(values.preferredPickupDate) : "Not selected"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Preferred collection time</dt>
                    <dd className="mt-1 text-sm text-[var(--foreground)]">{values.preferredPickupTime || "Not selected"}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Additional instructions</dt>
                    <dd className="mt-1 text-sm text-[var(--foreground)]">{values.additionalNotes.trim() || "No additional instructions provided."}</dd>
                  </div>
                </dl>
              </section>

              <section className="rounded-xl border border-[var(--border)] bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="max-w-2xl">
                    <h3 className="text-sm font-semibold text-[var(--foreground)]">Estimated collection fee</h3>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      This estimate uses the current admin-defined category prices shown above. The backend revalidates
                      categories/service area and recalculates the estimate from current prices when you submit. The
                      stored request keeps a server-side price snapshot; final fee is confirmed after actual collected weight is recorded.
                    </p>
                  </div>
                  <div className="min-w-[180px] rounded-xl bg-[var(--surface-muted)] px-4 py-3 text-right">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Total estimated fee</p>
                    <p className="mt-1 text-2xl font-bold text-[var(--foreground)]">
                      {estimate.complete ? `${formatAmount(estimate.total)} ${estimate.currency}` : "Unavailable"}
                    </p>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      {estimate.lines.length} {estimate.lines.length === 1 ? "category" : "categories"} • Total quantity: {estimate.quantitySummary}
                    </p>
                  </div>
                </div>
                <div className="mt-4 overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border)] text-xs uppercase tracking-wide text-[var(--muted)]">
                        <th className="py-2 pr-3 font-semibold">Category</th>
                        <th className="py-2 pr-3 font-semibold">Qty</th>
                        <th className="py-2 pr-3 font-semibold">Unit price</th>
                        <th className="py-2 text-right font-semibold">Estimated fee</th>
                      </tr>
                    </thead>
                    <tbody>
                      {estimate.lines.map(({ item, category, price, quantity, lineTotal }, index) => (
                        <tr key={`fee-${item.wasteCategory}-${index}`} className="border-b border-gray-100 last:border-0">
                          <td className="py-2 pr-3 text-[var(--foreground)]">{category?.name ?? "Category"}</td>
                          <td className="py-2 pr-3 text-gray-700">{Number.isFinite(quantity) && quantity > 0 ? `${quantity} ${item.unit}` : "-"}</td>
                          <td className="py-2 pr-3 text-gray-700">{price !== null ? formatAmount(price) : "Unavailable"}</td>
                          <td className="py-2 text-right font-medium text-[var(--foreground)]">{lineTotal !== null ? formatAmount(lineTotal) : "Unavailable"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="rounded-xl border border-[var(--primary)]/20 bg-[var(--primary-soft)] p-4">
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={reviewConfirmed}
                    onChange={(event) => {
                      setReviewConfirmed(event.target.checked);
                      if (event.target.checked) setError("");
                    }}
                    className="mt-1 h-4 w-4 shrink-0 accent-[var(--primary)]"
                  />
                  <span className="text-sm text-[var(--foreground)]">
                    <span className="font-semibold">I confirm these request details are correct.</span>{" "}
                    <span className="text-gray-700">
                      I understand the estimated fee is calculated from current admin-defined prices and the final fee is
                      confirmed after actual collected weight is recorded.
                    </span>
                  </span>
                </label>
              </section>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {/* Navigation / submit */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5">
            <div className="flex flex-wrap items-center gap-3">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={goBack}
                  disabled={submitting}
                  className="rounded-lg border border-[var(--border)] bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {step === 4 ? "Edit request" : "Back"}
                </button>
              ) : null}
              <Link
                href="/dashboard/requests"
                className={step > 1
                  ? "rounded-lg px-2 py-2.5 text-sm font-semibold text-[var(--muted)] hover:text-[var(--foreground)]"
                  : "rounded-lg border border-[var(--border)] bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]"}
              >
                Cancel
              </Link>
            </div>

            {step < 4 ? (
              <button
                type="button"
                onClick={goNext}
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--primary)] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]"
              >
                {step === 3 ? "Review request" : "Continue"}
                <Icons.arrowRight size={16} />
              </button>
            ) : (
              <div className="flex flex-col items-stretch gap-2 sm:items-end">
                <button
                  type="submit"
                  disabled={submitting || !reviewConfirmed}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? "Submitting request..." : "Confirm & submit request"}
                </button>
                {!reviewConfirmed && !submitting && (
                  <p className="text-xs text-[var(--muted)]">Confirm the details above to enable submission.</p>
                )}
              </div>
            )}
          </div>
        </form>
      </div>
    </DashboardShell>
  );
}
