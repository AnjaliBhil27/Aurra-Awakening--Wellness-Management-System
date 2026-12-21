import React from "react";
import { Link } from "react-router-dom";
import logo from "../assets/logo.png";

export default function Footer() {
  return (
    <footer className="bg-teal-900 text-cream/90 mt-20">
      <div className="max-w-7xl mx-auto px-6 md:px-10 py-14 grid md:grid-cols-4 gap-10">
        <div>
          <div className="flex items-center gap-3 mb-4">
            <img src={logo} alt="AURRA Awakening" className="h-12 w-12 object-contain" />
            <p className="font-serif text-lg">AURRA Awakening</p>
          </div>
          <p className="text-sm text-cream/70 leading-relaxed">
            Holistic Emotional Wellness — guiding you gently from overwhelm to inner clarity.
          </p>
        </div>
        <div>
          <p className="font-medium mb-3 text-gold-300">Explore</p>
          <ul className="space-y-2 text-sm text-cream/70">
            <li><Link to="/about" className="hover:text-cream">About AURRA</Link></li>
            <li><Link to="/modalities" className="hover:text-cream">Modalities</Link></li>
            <li><Link to="/programs" className="hover:text-cream">Programs</Link></li>
            <li><Link to="/team" className="hover:text-cream">Our Team</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-medium mb-3 text-gold-300">Support</p>
          <ul className="space-y-2 text-sm text-cream/70">
            <li><Link to="/faq" className="hover:text-cream">FAQ</Link></li>
            <li><Link to="/contact" className="hover:text-cream">Contact Us</Link></li>
            <li><Link to="/plans" className="hover:text-cream">Plans & Pricing</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-medium mb-3 text-gold-300">Get in Touch</p>
          <ul className="space-y-2 text-sm text-cream/70">
            <li>hello@aurraawakening.com</li>
            <li>WhatsApp: +91 7822968401</li>
            <li>Instagram: @aurraawakening</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-cream/10 text-center text-xs text-cream/50 py-5">
        © {new Date().getFullYear()} AURRA Awakening. All rights reserved.
      </div>
    </footer>
  );
}
