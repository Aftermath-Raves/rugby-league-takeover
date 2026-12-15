import React from "react";
import { ArrowLeft, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { lightImpact } from "@/lib/native/haptics";
import SupporterBackdrop, { TicketFoil } from "@/components/account/SupporterBackdrop";

export default function AuthLayout({ icon: Icon, title, subtitle, footer, children }) {
  return (
    <SupporterBackdrop>
      {(logo) => (
        <div className="supporter-auth min-h-dvh">
          <nav aria-label="Site" className="supporter-links">
            <Link to="/" onClick={lightImpact}><ArrowLeft size={16} /> Back to site</Link>
          </nav>
          <div className="supporter-auth-body">
            <div className="supporter-brand">
              <img src={logo} alt="" />
              <div>
                <p className="supporter-label"><Star size={12} fill="currentColor" /> Las Vegas</p>
                <p className="font-display uppercase">Rugby League <span>Takeover</span></p>
              </div>
            </div>
            <section className="supporter-ticket" aria-labelledby="auth-title">
              <TicketFoil />
              <header>
                {Icon && <div className="supporter-ticket-icon"><Icon size={24} aria-hidden /></div>}
                <h1 id="auth-title" className="font-display uppercase">{title}</h1>
                {subtitle && <p>{subtitle}</p>}
              </header>
              <div className="supporter-ticket-form">{children}</div>
              {footer && <footer>{footer}</footer>}
            </section>
          </div>
        </div>
      )}
    </SupporterBackdrop>
  );
}
