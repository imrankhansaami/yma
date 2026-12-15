"use client";

import { Separator } from "@/components/ui/separator";
import { applyPromoCode } from "@/services/promo.service";
import {
  CartExtra,
  computeExtrasTotal,
  useCartStore,
} from "@/store/useCartStore";
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHOD_OPTIONS,
  type PaymentMethod,
} from "@/lib/validation/checkout-schema";
import Image from "next/image";
import { useMemo, useState } from "react";
import { toast } from "sonner";

export default function OrderOverview({
  deliveryTime = "",
  collectionTime = "",
  floorType = "",
  paymentMethod = PAYMENT_METHOD_OPTIONS.CASH_ON_DELIVERY,
  onPaymentMethodChange,
  isBusinessOrder = false,
  onPromoChange,
}: {
  deliveryTime?: string;
  collectionTime?: string;
  floorType?: string;
  /** Chosen in the checkout form; shown here so the two can never disagree. */
  paymentMethod?: string;
  /** Set from here too, so the payment method can be picked in either place. */
  onPaymentMethodChange?: (v: PaymentMethod) => void;
  /** Business orders also get the bank transfer option. */
  isBusinessOrder?: boolean;
  /** Reports the promo code that is currently applied, so the order can carry it. */
  onPromoChange?: (code: string) => void;
}) {
  const store = useCartStore?.() as any;

  const items = (store?.items as any[])?.length
    ? (store.items as any[]).map((it) => ({
        id: it.id,
        title: it.title ?? it.name,
        image: it.image,
        qty: Number(it.quantity ?? 1),
        price: Number(it.pricePerDay ?? it.price ?? 0),
        from:
          it.startDateISO && it.endDateISO
            ? `From: ${new Date(it.startDateISO).toLocaleString("en-US", {
                month: "short",
                day: "numeric",
              })} - ${new Date(it.endDateISO).toLocaleString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}`
            : "",
        days: it.days ?? 1,
        extras: (it.extras ?? []) as CartExtra[],
      }))
    : [];

  const computedSubtotal = useMemo(
    () =>
      items.reduce(
        (s, it) => s + it.price * it.days + computeExtrasTotal(it.extras, it.days),
        0
      ),
    [items],
  );
  const subTotal =
    typeof store?.subtotal === "number" && store.subtotal > 0
      ? store.subtotal
      : computedSubtotal;

  const standardDelivery = /standard/i.test(deliveryTime);
  const standardCollection = /standard/i.test(collectionTime);
  const shipping = !standardDelivery && deliveryTime ? 10 : 0;
  // Fixed collection fees: £10 up to 7:00 PM, £15 at 7:30 PM, £30 at 8:30 PM,
  // £40 for Overnight Collection. The "After 5PM" standard pickup is free.
  const collectionFee =
    !standardCollection && collectionTime
      ? /overnight/i.test(collectionTime)
        ? 40
        : /8:30/i.test(collectionTime)
          ? 30
          : /7:30/i.test(collectionTime)
            ? 15
            : 10
      : 0;

  const [couponOpen, setCouponOpen] = useState<boolean>(false);
  const [couponApplied, setCouponApplied] = useState<boolean>(false);
  const [couponInput, setCouponInput] = useState("");
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);
  const [appliedPromoData, setAppliedPromoData] = useState<{
    discount: number;
    finalAmount: number;
    promoCode: string;
  } | null>(null);

  const couponValue = appliedPromoData?.discount ?? 0;

  // £10 placement fee applies outdoors on a hard surface or on artificial
  // grass. Indoors is always free, including indoors on a hard surface.
  const isIndoors = /indoors/i.test(floorType);
  const needsPlacementFee =
    !isIndoors && (/hard surface/i.test(floorType) || /artificial grass/i.test(floorType));
  const floorFee = needsPlacementFee ? 10 : 0;

  const total =
    subTotal - couponValue + shipping + collectionFee + floorFee;

  // "Your selections": the checkout choices that move the price, shown the
  // moment each one is picked so the Total never jumps without explanation.
  const stripFeeSuffix = (value: string) =>
    String(value || "")
      .replace(/\s*\((?:\+£\d+(?:\.\d+)?|Free)\)\s*$/i, "")
      .trim();
  const selections: { label: string; value: string; fee: number }[] = [];
  if (deliveryTime) {
    selections.push({
      label: "Delivery time",
      value: stripFeeSuffix(deliveryTime),
      fee: shipping,
    });
  }
  if (collectionTime) {
    selections.push({
      label: "Collection time",
      value: stripFeeSuffix(collectionTime),
      fee: collectionFee,
    });
  }
  if (floorType) {
    selections.push({
      label: "Placement",
      value: floorType,
      fee: floorFee,
    });
  }

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) {
      toast.error("Please enter a promo code");
      return;
    }

    setIsApplyingCoupon(true);

    try {
      const orderAmount = subTotal + shipping + collectionFee + floorFee;

      const response = await applyPromoCode({
        promo: couponInput.trim(),
        orderAmount,
      });

      if (response.success) {
        setAppliedPromoData({
          discount: response.discount,
          finalAmount: response.finalAmount,
          promoCode: couponInput.trim(),
        });
        setCouponApplied(true);
        onPromoChange?.(couponInput.trim());
        toast.success(response.message || "Promo code applied successfully!");
      }
    } catch (error: any) {
      const errorMessage =
        error?.response?.data?.message ||
        error?.message ||
        "Failed to apply promo code";
      toast.error(errorMessage);
      console.error("Error applying promo code:", error);
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  const handleCancelCoupon = () => {
    setCouponApplied(false);
    setAppliedPromoData(null);
    setCouponInput("");
    onPromoChange?.("");
    toast.info("Promo code removed");
  };

  return (
    <div className="rounded-md bg-brand-gray-50 min-w-0">
      <div className="p-4">
        <h3 className="mb-3 text-[18px] font-semibold text-ink-900">
          Order Overview
        </h3>

        {/* Items table */}
        <div className="overflow-hidden">
          {/* Header */}
          <div className="flex justify-between px-4 py-2 text-sm font-medium text-ink-900">
            <span className="min-w-0">Details</span>
            <span className="text-right">Total Price</span>
          </div>
          <Separator className="col-span-2 my-3" />

          {/* Rows */}
          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-gray-600">
              Your basket is empty. Add a product from the booking catalogue to
              continue.
            </p>
          ) : null}
          {items.map((it, idx) => (
            <div
              key={`${it.id}-${idx}`}
              className="grid grid-cols-[minmax(0,1fr),auto] items-center py-3 text-sm"
            >
              <div className="flex items-start gap-3 min-w-0">
                <Image
                  src={it.image}
                  alt={it.title}
                  width={40}
                  height={40}
                  className="h-10 w-10 rounded-md bg-white object-contain"
                />
                <div className="space-y-1 min-w-0">
                  <p className="line-clamp-2 text-ink-900 break-words">
                    {it.title}
                  </p>
                  <div className="text-[12px] leading-4 text-gray-600">
                    <div>{it.from}</div>
                    <div>
                      <span className="font-medium">Days:</span> {it.days}
                    </div>
                    {(it.extras ?? []).map((extra) => (
                      <div key={extra.key} className="text-gray-500">
                        + {extra.label}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="text-right text-ink-900">
                <span className="font-medium">
                  £{it.price * it.days + computeExtrasTotal(it.extras, it.days)}
                </span>
              </div>

              <Separator className="col-span-2 my-3" />
            </div>
          ))}
        </div>

        {/* Summary */}
        <div className="mt-4 space-y-8 text-sm">
          {/* Sub-Total */}
          <div className="flex items-center justify-between">
            <span className="text-ink-900">Sub-Total:</span>
            <span className="font-medium text-brand-orange-500">
              £{subTotal}
            </span>
          </div>

          {/* Your selections — price-affecting choices, updated live */}
          {selections.length > 0 && (
            <div>
              <div className="mb-2 font-medium text-ink-900">
                Your selections
              </div>
              <div className="space-y-2">
                {selections.map((selection) => (
                  <div
                    key={selection.label}
                    className="flex items-start justify-between gap-3"
                  >
                    <span className="text-ink-900">
                      {selection.label}:{" "}
                      <span className="text-gray-700">{selection.value}</span>
                    </span>
                    <span className="whitespace-nowrap font-medium text-brand-orange-500">
                      {selection.fee > 0 ? `+£${selection.fee}` : "Free"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="mb-2 font-medium text-ink-900">Payment Method</div>

            <div className="space-y-2">
              <PaymentOption
                id="summary-payment-cod"
                label={PAYMENT_METHOD_LABELS.cash_on_delivery}
                checked={paymentMethod === PAYMENT_METHOD_OPTIONS.CASH_ON_DELIVERY}
                onSelect={() =>
                  onPaymentMethodChange?.(PAYMENT_METHOD_OPTIONS.CASH_ON_DELIVERY)
                }
              />

              {isBusinessOrder ? (
                <PaymentOption
                  id="summary-payment-bank"
                  label={PAYMENT_METHOD_LABELS.bank_transfer}
                  checked={paymentMethod === PAYMENT_METHOD_OPTIONS.BANK_TRANSFER}
                  onSelect={() =>
                    onPaymentMethodChange?.(PAYMENT_METHOD_OPTIONS.BANK_TRANSFER)
                  }
                />
              ) : null}
            </div>
          </div>

          {/* Promo / Coupon */}
          <div>
            <button
              type="button"
              onClick={() => setCouponOpen((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between text-left text-ink-900"
            >
              <span className="font-medium">Coupon Code</span>
              <span
                className={`ml-2 select-none transition-transform ${
                  couponOpen ? "rotate-180" : ""
                }`}
              >
                ⌄
              </span>
            </button>

            {couponOpen && (
              <div className="mt-2 text-sm">
                {couponApplied ? (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-ink-900">
                        Coupon Applied ({appliedPromoData?.promoCode})
                      </span>
                      <span className="font-medium text-brand-orange-500">
                        -£{couponValue.toFixed(2)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCancelCoupon}
                      className="mt-1 text-[13px] text-blue-600 hover:underline"
                    >
                      Cancel Coupon
                    </button>
                  </>
                ) : (
                  <div className="flex items-center gap-3">
                    <input
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Enter code"
                      disabled={isApplyingCoupon}
                      className="h-10 w-64 rounded-md border border-subtle bg-background px-3 text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 disabled:cursor-not-allowed"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      disabled={isApplyingCoupon || !couponInput.trim()}
                      className="text-[14px] font-medium text-blue-600 hover:underline disabled:opacity-50 disabled:cursor-not-allowed disabled:no-underline"
                    >
                      {isApplyingCoupon ? "Applying..." : "Apply Coupon"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Total */}
          <div className="flex items-center justify-end gap-4 text-[16px]">
            <span className="font-medium text-ink-900">Total:</span>
            <span className="font-semibold text-brand-orange-500">
              £{total.toFixed(2)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * One payment choice in the order summary.
 *
 * Kept in step with the form's PAYMENT METHOD section through the checkout page
 * state, so either place can be used to pick the method.
 */
function PaymentOption({
  id,
  label,
  checked,
  onSelect,
}: {
  id: string;
  label: string;
  checked: boolean;
  onSelect: () => void;
}) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-center justify-between gap-3"
    >
      <span className="flex items-start gap-2">
        <input
          id={id}
          type="radio"
          name="summary-payment"
          value={id}
          checked={checked}
          onChange={onSelect}
          className="mt-0.5 h-4 w-4 accent-brand-orange-500"
        />
        <span className="text-ink-900">{label}</span>
      </span>
      <span className="text-brand-orange-500">£0</span>
    </label>
  );
}
