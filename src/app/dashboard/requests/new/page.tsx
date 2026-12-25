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
import { Icons } from "@/components/ui/icons";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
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
  { id: 1, label: "Categories", title: "Select waste categories", description: "Choose every category you need collected. You can select more than one." },
  { id: 2, label: "Quantities", title: "Estimated quantities", description: "Give us a rough weight so we can estimate your fee. The operator records the actual weight after collection." },
  { id: 3, label: "Pickup", title: "Pickup information", description: "Tell us where and when the waste should be collected." },
  { id: 4, label: "Review", title: "Review request", description: "Check the details below, then submit your request." },
] as const;

const PICKUP_FIELDS: RequestFormField[] = [
  "serviceArea",
  "wasteDetails",
  "pickupAddress",
  "preferredPickupDate",
  "preferredPickupTime",
  "additionalNotes",
];

const todayIso = () => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
};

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

  const loadCategories = useCallback(async () => listActiveCategories(call), [call]);
  const loadServiceAreas = useCallback(async () => listActiveServiceAreas(call), [call]);
  const { state: categoriesState, refetch: refetchCategories } = useCustomerResource(
    "active-categories",
    loadCategories,
    isCustomer,
    true,
  );
  const { state: serviceAreasState, refetch: refetchServiceAreas } = useCustomerResource(
    "active-service-areas",
    loadServiceAreas,
    isCustomer,
    true,
  );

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
  const [createdRequest, setCreatedRequest] = useState<CollectionRequest | null>(null);

  // Keep a synchronous ref so rapid clicks always validate/advance from the
  // latest step instead of a stale render closure.
  const applyStep = (next: number) => {
    const clamped = Math.min(STEPS.length, Math.max(1, next));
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
    return { lines, complete, total };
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
  };

  const removeItem = (index: number) => {
    const removed = values.items[index];
    if (removed?.imagePreviewUrl) URL.revokeObjectURL(removed.imagePreviewUrl);
    setValues((current) => ({
      ...current,
      items: current.items.filter((_, itemIndex) => itemIndex !== index),
    }));
    clearItemErrors();
  };

  const setPickupField = (field: RequestFormField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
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
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    // Submitting before the review step (for example pressing Enter in an
    // input) advances the wizard instead of sending an incomplete request.
    if (stepRef.current < STEPS.length) {
      goNext();
      return;
    }

    setError("");
    setFieldErrors({});

    const validation = validateRequestForm(values, { wasteDetailsFallback: buildWasteDetails() });
    if (!validation.payload || !validation.payload.items) {
      setFieldErrors(validation.errors);
      setError("Please correct the highlighted fields.");
      for (const candidate of [1, 2, 3]) {
        if (Object.keys(filterErrorsForStep(validation.errors, candidate)).length > 0) {
          applyStep(candidate);
          break;
        }
      }
      scrollTop();
      return;
    }

    setSubmitting(true);
    try {
      // Upload optional waste images first; the backend verifies each URL is an
      // image upload owned by this customer before linking it to the request.
      const payloadItems = await Promise.all(
        validation.payload.items.map(async (item, index) => {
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

      const payload: CreateCollectionRequestPayload = { ...validation.payload, items: payloadItems };
      const request = await createCustomerRequest(call, payload);
      setCreatedRequest(request);
      resetForm();
      applyStep(1);
      scrollTop();
      toast.success(
        "Collection request submitted",
        `Request ${request.requestNumber ?? formatRequestNumber(request.id)} is now awaiting review.`,
      );
    } catch (caught) {
      const message = getApiMessage(caught);
      const apiFieldErrors = mapApiFieldErrors(caught);
      setError(message);
      setFieldErrors(apiFieldErrors);
      toast.error("Could not submit request", message);
      for (const candidate of [1, 2, 3]) {
        if (Object.keys(filterErrorsForStep(apiFieldErrors, candidate)).length > 0) {
          applyStep(candidate);
          break;
        }
      }
    } finally {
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
            href="/dashboard/requests"
            className="inline-flex items-center rounded-lg border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
          >
            Back to requests
          </Link>
        }
      >
        <div role="status" className="eco-card p-6 sm:p-8">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]">
            <Icons.checkCircle size={24} />
          </span>
          <h2 className="mt-4 text-xl font-bold text-[var(--foreground)]">Collection request submitted</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Your request number is{" "}
            <span className="font-mono font-semibold text-[var(--foreground)]">{requestNumber}</span>. Keep
            it for reference — you can track progress from My Requests at any time.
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

          <dl className="mt-6 grid gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 sm:grid-cols-3">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Estimated fee</dt>
              <dd className="mt-1 text-sm font-semibold text-[var(--foreground)]">{formatAmount(createdRequest.estimatedAmount)}</dd>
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
            A collection fee is only an estimate until the operator records the actual collected weight.
            Payment status is <span className="font-medium">unpaid</span> until you complete checkout after collection.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={`/dashboard/requests/${createdRequest.id}`}
              className="rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]"
            >
              View request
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
        {/* Stepper */}
        <nav aria-label="Request steps" className="mb-6">
          <ol className="flex flex-wrap items-center gap-2">
            {STEPS.map((s, index) => {
              const isCurrent = s.id === step;
              const isComplete = s.id < step;
              return (
                <li key={s.id} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => goToStep(s.id)}
                    disabled={s.id >= step}
                    aria-current={isCurrent ? "step" : undefined}
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      isCurrent
                        ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                        : isComplete
                          ? "border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)] hover:bg-[var(--primary-soft)]"
                          : "border-[var(--border)] bg-white text-[var(--muted)]"
                    } disabled:cursor-default`}
                  >
                    <span
                      className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${
                        isCurrent
                          ? "bg-white/20 text-white"
                          : isComplete
                            ? "bg-[var(--primary)] text-white"
                            : "bg-[var(--surface-muted)] text-[var(--muted)]"
                      }`}
                    >
                      {isComplete ? <Icons.checkCircle size={12} /> : s.id}
                    </span>
                    {s.label}
                  </button>
                  {index < STEPS.length - 1 && <span aria-hidden className="h-px w-4 bg-[var(--border)] sm:w-6" />}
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

          {/* STEP 4: Review */}
          {step === 4 && (
            <div className="space-y-5">
              <section className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-[var(--foreground)]">Selected categories</h3>
                  <button type="button" onClick={() => goToStep(1)} className="text-xs font-semibold text-[var(--primary)] hover:underline">
                    Edit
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
                          className="h-14 w-14 shrink-0 rounded-lg border border-[var(--border)] object-cover"
                        />
                      ) : (
                        <SafeImage
                          src={category?.imageUrl ?? ""}
                          alt=""
                          className="h-14 w-14 shrink-0 rounded-lg border border-[var(--border)] object-cover"
                          fallback={
                            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--primary)]">
                              <Icons.recycle size={16} />
                            </span>
                          }
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="text-sm font-semibold text-[var(--foreground)]">{category?.name ?? "Category"}</p>
                          <p className="text-sm font-semibold text-[var(--foreground)]">
                            {lineTotal !== null ? formatAmount(lineTotal) : "Unavailable"}
                          </p>
                        </div>
                        <p className="mt-1 text-xs text-[var(--muted)]">
                          {Number.isFinite(quantity) && quantity > 0 ? `${quantity} ${item.unit}` : "Quantity not set"}
                          {" · "}
                          {price !== null ? `${formatAmount(price)} per ${item.unit}` : "Unit price not set"}
                        </p>
                        {item.description.trim() && (
                          <p className="mt-1 text-xs text-gray-700">Description: {item.description.trim()}</p>
                        )}
                        {item.imageFile && (
                          <p className="mt-1 text-xs text-[var(--primary)]">Waste image attached ({item.imageFile.name})</p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-[var(--foreground)]">Pickup information</h3>
                  <button type="button" onClick={() => goToStep(3)} className="text-xs font-semibold text-[var(--primary)] hover:underline">
                    Edit
                  </button>
                </div>
                <dl className="mt-3 grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">City or area</dt>
                    <dd className="mt-1 text-sm text-[var(--foreground)]">{serviceAreaName ?? "Not selected"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Preferred pickup</dt>
                    <dd className="mt-1 text-sm text-[var(--foreground)]">
                      {values.preferredPickupDate ? formatDate(values.preferredPickupDate) : "Not selected"}
                      {values.preferredPickupTime ? `, ${values.preferredPickupTime}` : ""}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Pickup address</dt>
                    <dd className="mt-1 text-sm text-[var(--foreground)]">{values.pickupAddress || "Not provided"}</dd>
                  </div>
                  {values.additionalNotes.trim() && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Additional instructions</dt>
                      <dd className="mt-1 text-sm text-[var(--foreground)]">{values.additionalNotes.trim()}</dd>
                    </div>
                  )}
                </dl>
              </section>

              <section className="rounded-xl border border-[var(--border)] bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--foreground)]">Estimated collection fee</h3>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      Based on current admin-defined prices and your estimated quantities. The server
                      recalculates and stores a price snapshot when you submit. The final fee uses the
                      actual weight recorded after collection.
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Estimated total</p>
                    <p className="mt-1 text-2xl font-bold text-[var(--foreground)]">
                      {estimate.complete ? formatAmount(estimate.total) : "Unavailable"}
                    </p>
                  </div>
                </div>
              </section>

              <p className="text-xs text-gray-500">
                By submitting you confirm the details are correct. Your request will be set to{" "}
                <span className="font-medium">requested</span> with payment status{" "}
                <span className="font-medium">unpaid</span>. EcoCycle staff review and assign an operator;
                customers cannot assign operators or approve requests.
              </p>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {/* Navigation / submit */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5">
            {step > 1 ? (
              <button
                type="button"
                onClick={goBack}
                disabled={submitting}
                className="rounded-lg border border-[var(--border)] bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Back
              </button>
            ) : (
              <Link
                href="/dashboard/requests"
                className="rounded-lg border border-[var(--border)] bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]"
              >
                Cancel
              </Link>
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={goNext}
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--primary)] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]"
              >
                Continue
                <Icons.arrowRight size={16} />
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--primary)] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? "Submitting request..." : "Submit request"}
              </button>
            )}
          </div>
        </form>
      </div>
    </DashboardShell>
  );
}
