import React, { useState } from 'react';
import { Mail, Phone, MapPin, Clock, CheckCircle2, Send, Sparkles, Loader2, Database, MessageCircle } from 'lucide-react';
import Breadcrumbs from '../components/Breadcrumbs';
import { submitContactInquiry } from '../services/inquiryService';

export default function Contact() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: 'Styling Assistance',
    message: ''
  });
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDbSaved, setIsDbSaved] = useState(false);
  const [errors, setErrors] = useState({});

  const validate = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Please provide your name.';
    if (!formData.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Please provide a valid email address.';
    }
    if (!formData.message.trim() || formData.message.trim().length < 10) {
      newErrors.message = 'Please provide a message with at least 10 characters.';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    const result = await submitContactInquiry({
      name: formData.name,
      email: formData.email,
      phone: formData.phone,
      message: `[${formData.subject}] ${formData.message}`
    });
    setIsSubmitting(false);

    setIsDbSaved(result.success && !result.simulated);
    setIsSubmitted(true);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
      <Breadcrumbs items={[{ label: 'Contact Us' }]} />

      <div className="max-w-3xl mx-auto text-center my-8 sm:my-12">
        <span className="text-xs uppercase tracking-luxury text-brand-rose font-medium block mb-2">
          Boutique Concierge
        </span>
        <h1 className="font-serif text-3xl sm:text-5xl text-brand-navy font-normal mb-3">
          We Would Love to Assist You
        </h1>
        <p className="text-xs sm:text-sm text-brand-muted font-light max-w-lg mx-auto">
          For styling consultations, fabric inquiries, bespoke sizing, or boutique visits, connect with our friendly boutique specialists.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 mt-12 items-start">
        
        {/* Contact Info & Flagship Details (5 cols on lg) */}
        <div className="lg:col-span-5 bg-brand-navy text-brand-ivory p-8 sm:p-10 rounded-3xl shadow-card space-y-8">
          <div>
            <span className="text-xs uppercase tracking-luxury text-brand-champagne font-semibold block mb-1">
              Boutique Studio
            </span>
            <h2 className="font-serif text-2xl font-normal text-brand-ivory">
              Lils Spun Boutique
            </h2>
            <p className="text-xs text-brand-ivory/70 mt-2 leading-relaxed">
              Experience our curated weaves and personal styling in our signature studio atmosphere.
            </p>
          </div>

          <div className="space-y-5 text-xs text-brand-ivory/80">
            <div className="flex items-start gap-3.5">
              <MapPin className="w-5 h-5 text-brand-champagne shrink-0 mt-0.5" />
              <div>
                <strong className="text-brand-ivory block font-medium">Boutique Address</strong>
                <p className="mt-0.5 text-brand-ivory/80 leading-relaxed">
                  LILS SPUN BOUTIQUE, SREE RAM GANESH ARCADE, RESIDENCY ROAD, ASRAMAM, KOLLAM, KERALA - 691002, INDIA
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <Phone className="w-5 h-5 text-brand-champagne shrink-0 mt-0.5" />
              <div>
                <strong className="text-brand-ivory block font-medium">Phone Support</strong>
                <p className="mt-0.5 text-brand-ivory/80">
                  <a href="tel:+919747446174" className="hover:text-brand-champagne transition-colors">
                    +91 97474 46174
                  </a>
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <MessageCircle className="w-5 h-5 text-brand-champagne shrink-0 mt-0.5" />
              <div>
                <strong className="text-brand-ivory block font-medium">WhatsApp Assistance</strong>
                <p className="mt-0.5 text-brand-ivory/80">
                  <a
                    href="https://wa.me/919778465361?text=Hello%20Lils%20Spun%20Boutique,%20I%20would%20like%20to%20inquire%20about%20your%20collection."
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-brand-champagne transition-colors"
                  >
                    +91 97784 65361 (Chat on WhatsApp)
                  </a>
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <Mail className="w-5 h-5 text-brand-champagne shrink-0 mt-0.5" />
              <div>
                <strong className="text-brand-ivory block font-medium">Email Inquiries</strong>
                <p className="mt-0.5 text-brand-ivory/80">
                  <a href="mailto:lilsspunboutique@gmail.com" className="hover:text-brand-champagne transition-colors">
                    lilsspunboutique@gmail.com
                  </a>
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-5 h-5 flex items-center justify-center text-brand-champagne shrink-0 mt-0.5">
                <svg className="w-4 h-4 fill-none stroke-current" viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
                </svg>
              </div>
              <div>
                <strong className="text-brand-ivory block font-medium">Instagram</strong>
                <p className="mt-0.5 text-brand-ivory/80">
                  <a
                    href="https://www.instagram.com/lils.spunboutique/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-brand-champagne transition-colors"
                  >
                    @lils.spunboutique
                  </a>
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <Clock className="w-5 h-5 text-brand-champagne shrink-0 mt-0.5" />
              <div>
                <strong className="text-brand-ivory block font-medium">Visiting Hours</strong>
                <p className="mt-0.5 text-brand-ivory/70">
                  Monday to Saturday: 10:00 AM – 7:30 PM IST<br />
                  Sunday: By prior styling appointment
                </p>
              </div>
            </div>
          </div>

        </div>

        {/* Contact Form (7 cols on lg) */}
        <div className="lg:col-span-7 bg-white p-8 sm:p-10 rounded-3xl border border-brand-border shadow-soft">
          {isSubmitted ? (
            <div className="py-12 text-center space-y-4 animate-in fade-in">
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <h3 className="font-serif text-2xl text-brand-navy font-medium">
                Thank You for Reaching Out
              </h3>
              <p className="text-xs sm:text-sm text-brand-muted max-w-md mx-auto leading-relaxed">
                Your message has been received by our boutique team. Our concierge will review your message and respond within 24 hours.
              </p>
              <button
                onClick={() => {
                  setIsSubmitted(false);
                  setFormData({
                    name: '',
                    email: '',
                    phone: '',
                    subject: 'Styling Assistance',
                    message: ''
                  });
                }}
                className="mt-4 px-6 py-2.5 bg-brand-navy text-brand-ivory rounded-full text-xs uppercase tracking-widest font-semibold"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <h2 className="font-serif text-xl font-medium text-brand-navy mb-4">
                Send a Message
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-brand-navy font-medium mb-1">Your Name *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => {
                      setFormData({ ...formData, name: e.target.value });
                      if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
                    }}
                    placeholder="e.g. Maya Nair"
                    className="w-full bg-brand-ivory/60 border border-brand-border rounded-xl p-3 text-xs text-brand-navy focus:outline-none focus:ring-1 focus:ring-brand-navy"
                  />
                  {errors.name && <p className="text-red-600 text-[11px] mt-1">{errors.name}</p>}
                </div>

                <div>
                  <label className="block text-brand-navy font-medium mb-1">Email Address *</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => {
                      setFormData({ ...formData, email: e.target.value });
                      if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                    }}
                    placeholder="e.g. maya@example.com"
                    className="w-full bg-brand-ivory/60 border border-brand-border rounded-xl p-3 text-xs text-brand-navy focus:outline-none focus:ring-1 focus:ring-brand-navy"
                  />
                  {errors.email && <p className="text-red-600 text-[11px] mt-1">{errors.email}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-brand-navy font-medium mb-1">Phone Number (Optional)</label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className="w-full bg-brand-ivory/60 border border-brand-border rounded-xl p-3 text-xs text-brand-navy focus:outline-none focus:ring-1 focus:ring-brand-navy"
                  />
                </div>

                <div>
                  <label className="block text-brand-navy font-medium mb-1">Inquiry Topic</label>
                  <select
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    className="w-full bg-brand-ivory/60 border border-brand-border rounded-xl p-3 text-xs text-brand-navy focus:outline-none focus:ring-1 focus:ring-brand-navy"
                  >
                    <option value="Styling Assistance">Styling & Sizing Consultation</option>
                    <option value="Custom Order">Bespoke / Custom Stitching</option>
                    <option value="Order Status">Order Tracking & Dispatch</option>
                    <option value="Boutique Visit">Visiting the Kerala Studio</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-brand-navy font-medium mb-1">Your Message *</label>
                <textarea
                  rows="4"
                  value={formData.message}
                  onChange={(e) => {
                    setFormData({ ...formData, message: e.target.value });
                    if (errors.message) setErrors((prev) => ({ ...prev, message: '' }));
                  }}
                  placeholder="Tell us about the occasion you are preparing for or the garment you wish to know more about..."
                  className="w-full bg-brand-ivory/60 border border-brand-border rounded-xl p-3 text-xs text-brand-navy focus:outline-none focus:ring-1 focus:ring-brand-navy"
                />
                {errors.message && <p className="text-red-600 text-[11px] mt-1">{errors.message}</p>}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full sm:w-auto px-8 py-3.5 bg-brand-navy hover:bg-brand-navy-light disabled:opacity-75 text-brand-ivory rounded-full text-xs uppercase tracking-widest font-semibold flex items-center justify-center gap-2 shadow-card transition-all"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 text-brand-champagne animate-spin" />
                    <span>Sending Inquiry...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5 text-brand-champagne" />
                    <span>Send Message</span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>

      </div>
    </div>
  );
}
