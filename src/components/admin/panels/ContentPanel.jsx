import React from "react";
import { useQuery } from "@tanstack/react-query";
import AdminWorkspace from "../AdminWorkspace";
import { Newspaper, Plane, Award, Quote, HelpCircle, Images } from "lucide-react";
import { base44 } from "@/api/base44Client";
import NewsManager from "../NewsManager";
import TravelPackagesManager from "../TravelPackagesManager";
import PartnersManager from "../PartnersManager";
import TestimonialsManager from "../TestimonialsManager";
import FaqManager from "../FaqManager";
import GalleryManager from "../GalleryManager";

export default function ContentPanel() {
  const { data: news = [] } = useQuery({ queryKey: ["news"], queryFn: () => base44.entities.NewsArticle.list("-published_date", 50) });
  const { data: packages = [] } = useQuery({ queryKey: ["packages"], queryFn: () => base44.entities.TravelPackage.list("sort_order", 200) });
  const { data: partners = [] } = useQuery({ queryKey: ["partners"], queryFn: () => base44.entities.Partner.list("sort_order", 200), retry: false, meta: { silent: true } });
  const { data: testimonials = [] } = useQuery({ queryKey: ["testimonials"], queryFn: () => base44.entities.Testimonial.list("sort_order", 200), retry: false, meta: { silent: true } });
  const { data: faqs = [] } = useQuery({ queryKey: ["faqs"], queryFn: () => base44.entities.Faq.list("sort_order", 200), retry: false, meta: { silent: true } });
  const { data: gallery = [] } = useQuery({ queryKey: ["gallery"], queryFn: () => base44.entities.GalleryItem.list("sort_order", 200), retry: false, meta: { silent: true } });

  const tabs = [
    { id: "news", label: "News", icon: Newspaper, count: news.length, content: <NewsManager articles={news} /> },
    { id: "packages", label: "Travel", icon: Plane, count: packages.length, content: <TravelPackagesManager packages={packages} /> },
    { id: "partners", label: "Partners", icon: Award, count: partners.length, content: <PartnersManager partners={partners} /> },
    { id: "testimonials", label: "Testimonials", icon: Quote, count: testimonials.length, content: <TestimonialsManager testimonials={testimonials} /> },
    { id: "faqs", label: "FAQs", icon: HelpCircle, count: faqs.length, content: <FaqManager faqs={faqs} category="general" /> },
    { id: "gallery", label: "Gallery", icon: Images, count: gallery.length, content: <GalleryManager items={gallery} /> },
  ];

  return <AdminWorkspace label="Content tools" tabs={tabs} />;
}
