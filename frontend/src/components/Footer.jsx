import {
  Facebook,
  Instagram,
  Linkedin,
  Mail,
  MapPin,
  Phone,
} from "lucide-react";
import { Link } from "react-router-dom";
import Brand from "@/components/Brand";
import { handleSectionClick } from "@/lib/scroll";

const sectionLinks = [
  { label: "Home", sectionId: "home" },
  { label: "Features", sectionId: "features" },
  { label: "Events", sectionId: "events" },
  { label: "About", sectionId: "about" },
  { label: "Contact", sectionId: "contact" },
];

function Footer() {
  return (
    <footer id="contact" className="bg-slate-950 text-slate-300">
      <div className="app-container grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_.8fr_1fr_.8fr]">
        <div>
          <Brand to="/" className="w-fit rounded-xl bg-white p-2" />
          <p className="mt-4 max-w-sm text-sm leading-6 text-slate-400">
            Building safer, more connected communities through reliable event
            safety and missing person assistance.
          </p>
        </div>
        <div>
          <h3 className="font-bold text-white">Quick Links</h3>
          <div className="mt-4 flex flex-col gap-3 text-sm">
            {sectionLinks.map((link) => (
              <a
                key={link.label}
                href={`#${link.sectionId}`}
                onClick={(e) => handleSectionClick(link.sectionId, e, null)}
                className="hover:text-white cursor-pointer"
              >
                {link.label}
              </a>
            ))}
            <Link to="/login" className="hover:text-white">
              Login
            </Link>
            <Link to="/register" className="hover:text-white">
              Register
            </Link>
          </div>
        </div>
        <div>
          <h3 className="font-bold text-white">Contact</h3>
          <div className="mt-4 space-y-3 text-sm">
            <p className="flex gap-3">
              <Mail className="size-4 shrink-0 text-brand-500" />
              help@yatra-saarthi.org
            </p>
            <p className="flex gap-3">
              <Phone className="size-4 shrink-0 text-brand-500" />
              +91 98765 43210
            </p>
            <p className="flex gap-3">
              <MapPin className="size-4 shrink-0 text-brand-500" />
              Nashik, Maharashtra, India
            </p>
          </div>
        </div>
        <div>
          <h3 className="font-bold text-white">Follow Us</h3>
          <div className="mt-4 flex gap-3">
            {[Facebook, Instagram, Linkedin].map((Icon, index) => (
              <a
                key={index}
                href="#"
                aria-label="Social media"
                className="grid size-10 place-items-center rounded-lg bg-slate-900 transition hover:bg-brand-600 hover:text-white"
              >
                <Icon className="size-4" />
              </a>
            ))}
          </div>
        </div>
      </div>
      <div className="border-t border-slate-800">
        <div className="app-container flex flex-col gap-3 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; 2026 Yatra Saarthi. All rights reserved.</p>
          <p>Privacy Policy &nbsp; Terms of Service &nbsp; Accessibility</p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
