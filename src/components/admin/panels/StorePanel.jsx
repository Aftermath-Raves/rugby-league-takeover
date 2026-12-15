import React from "react";
import { useQuery } from "@tanstack/react-query";
import AdminWorkspace from "../AdminWorkspace";
import { ShoppingBag, Package, HelpCircle, TicketPercent, BadgePercent, ScanLine } from "lucide-react";
import { base44 } from "@/api/base44Client";
import ProductsManager from "../ProductsManager";
import OrdersManager from "../OrdersManager";
import FaqManager from "../FaqManager";
import PromoCodesManager from "../PromoCodesManager";
import MembershipDiscountsManager from "../MembershipDiscountsManager";
import BarScannerAccessManager from "../BarScannerAccessManager";

export default function StorePanel() {
  const { data: products = [], isLoading: productsLoading } = useQuery({ queryKey: ["products"], queryFn: () => base44.entities.Product.list("sort_order", 200) });
  const { data: orders = [] } = useQuery({ queryKey: ["orders"], queryFn: () => base44.entities.StoreOrder.list("-created_date", 1000) });
  const { data: faqs = [] } = useQuery({ queryKey: ["faqs"], queryFn: () => base44.entities.Faq.list("sort_order", 200), retry: false, meta: { silent: true } });

  const tabs = [
    { id: "products", label: "Products", icon: Package, count: products.length, content: <ProductsManager products={products} loading={productsLoading} /> },
    { id: "orders", label: "Orders & shipping", icon: ShoppingBag, count: orders.length, content: <OrdersManager orders={orders} /> },
    { id: "promos", label: "Promo codes", icon: TicketPercent, content: <PromoCodesManager /> },
    { id: "member-discounts", label: "Member Perks", icon: BadgePercent, content: <MembershipDiscountsManager /> },
    { id: "bar-scanner", label: "Bar scanner", icon: ScanLine, content: <BarScannerAccessManager /> },
    { id: "faqs", label: "Store FAQs", icon: HelpCircle, count: faqs.length, content: <FaqManager faqs={faqs} /> },
  ];

  return <AdminWorkspace label="Store tools" tabs={tabs} />;
}
