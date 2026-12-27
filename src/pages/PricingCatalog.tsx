import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ChevronLeft, ChevronRight, Search, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/clinical/PageHeader";
import { EmptyState } from "@/components/clinical/EmptyState";
import { AppSpinner } from "@/components/ui/AppSpinner";
import {
  PricingService,
  type TariffItem,
  type TariffItemType,
} from "@/services/api/pricing.service";

const PAGE_SIZE = 40;

const PricingCatalog: React.FC = () => {
  const navigate = useNavigate();
  const [itemType, setItemType] = useState<TariffItemType>("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<TariffItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void PricingService.listTariffItems({
      itemType,
      search: debouncedSearch,
      page,
      pageSize: PAGE_SIZE,
    }).then((res) => {
      if (!active) return;
      setItems(res.items);
      setTotal(res.total);
      setUnavailable(res.unavailable);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [itemType, debouncedSearch, page]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title="Drug & procedure price list"
        description="Official NHIA 2025 reference tariffs in NGN, including estimated 10% HMO co-pay for covered medicines."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate("/subscription")}>
              Plans &amp; HMO
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
              <ArrowLeft size={15} strokeWidth={1.6} className="mr-1.5" />
              Back
            </Button>
          </div>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-grid grid-cols-3 gap-1 rounded-xl border border-[#B7CCD3] bg-white p-1">
          {[
            { id: "all" as const, label: "All" },
            { id: "medicine" as const, label: "Medicines" },
            { id: "procedure" as const, label: "Procedures" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setItemType(tab.id);
                setPage(1);
              }}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition-clinical ${
                itemType === tab.id
                  ? "bg-[#0B5F73] text-white"
                  : "text-[#263840] hover:text-[#0C1A21]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:max-w-sm">
          <Search
            size={15}
            strokeWidth={1.6}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#465A63]"
          />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search drug, code, or procedure"
            className="h-10 pl-9 text-sm"
          />
        </div>
      </div>

      {unavailable ? (
        <EmptyState
          icon={ShieldCheck}
          title="Price list not yet published"
          description="Run the NHIA tariff migration and seed SQL in Supabase to publish the full medicine and procedure price schedule."
          actionLabel="View care plans"
          onAction={() => navigate("/subscription")}
        />
      ) : loading ? (
        <Card className="flex h-48 items-center justify-center rounded-xl border border-[#B7CCD3] bg-white shadow-none">
          <AppSpinner size="md" className="text-[#0B5F73]" />
        </Card>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching tariffs"
          description="Try a different medicine name, procedure, or NHIA code."
        />
      ) : (
        <Card className="overflow-hidden rounded-xl border border-[#B7CCD3] bg-white shadow-none">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#B7CCD3] bg-[#F4F8F9] text-[#465A63]">
                  <th className="px-4 py-3 font-medium">Code</th>
                  <th className="px-4 py-3 font-medium">Description</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 text-right font-medium">Ref. price (₦)</th>
                  <th className="px-4 py-3 text-right font-medium">HMO 10% co-pay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#B7CCD3]">
                {items.map((item) => {
                  const copay =
                    item.item_type === "medicine"
                      ? Math.round((item.unit_price * item.co_pay_percent) / 100)
                      : null;
                  return (
                    <tr key={item.code} className="hover:bg-[#F4F8F9]/60">
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-[#465A63]">
                        {item.code}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#0C1A21]">{item.description}</p>
                        <p className="text-xs text-[#465A63]">{item.category}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 capitalize text-[#263840]">
                        {item.item_type}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-[#0C1A21]">
                        ₦{item.unit_price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-[#465A63]">
                        {copay != null ? `₦${copay.toLocaleString()}` : "Pre-auth"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#B7CCD3] px-4 py-3 text-sm text-[#465A63]">
            <span>
              {total.toLocaleString()} items · Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={15} /> Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next <ChevronRight size={15} />
              </Button>
            </div>
          </div>
        </Card>
      )}

      <p className="text-xs leading-relaxed text-[#465A63]">
        Reference tariffs are based on the April 2025 NHIA Medicine &amp; Procedure Price Lists. Retail pharmacy and private specialist prices may vary by facility and location. Final amounts are confirmed prior to payment.
      </p>
    </div>
  );
};

export default PricingCatalog;
