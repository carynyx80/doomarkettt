"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { Tabs } from "@/components/ui";
import { PageTitle, Skeleton } from "@/components/app/bits";
import { AuthGate } from "@/components/app/AuthGate";
import { DepositPanel } from "@/components/app/DepositPanel";
import { WithdrawPanel } from "@/components/app/WithdrawPanel";
import { useToasts } from "@/components/app/Toast";

type Tab = "deposit" | "withdraw";

export default function WalletPage() {
  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageTitle title="Wallet" sub="Move funds in and out of your private balance. Only you can see it." />
      <AuthGate>
        <Suspense fallback={<Skeleton className="h-72 rounded-2xl" />}>
          <WalletInner />
        </Suspense>
      </AuthGate>
    </div>
  );
}

function WalletInner() {
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>(params.get("tab") === "withdraw" ? "withdraw" : "deposit");
  const { toast, toasts } = useToasts();
  return (
    <div className="space-y-4">
      <Tabs<Tab>
        fullWidth
        aria-label="Wallet action"
        className="sm:max-w-xs"
        value={tab}
        onChange={(v) => {
          setTab(v);
          window.history.replaceState(null, "", v === "withdraw" ? "?tab=withdraw" : window.location.pathname);
        }}
        items={[
          { value: "deposit", label: <span className="inline-flex items-center gap-1.5"><ArrowDownToLine className="h-3.5 w-3.5" />Deposit</span> },
          { value: "withdraw", label: <span className="inline-flex items-center gap-1.5"><ArrowUpFromLine className="h-3.5 w-3.5" />Withdraw</span> },
        ]}
      />
      {tab === "deposit" ? <DepositPanel toast={toast} /> : <WithdrawPanel toast={toast} />}
      {toasts}
    </div>
  );
}
