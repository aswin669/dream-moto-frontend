"use client";

import React, { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button, Dialog, Input, Select, Textarea } from "@/components/admin/ui/primitives";
import { useAffiliateStore } from "@/context/AffiliateStoreContext";
import { generateReferralCode } from "@/lib/utils";
import type { Influencer, InfluencerStatus } from "@/types/affiliate";

export function AddInfluencerDialog({
  open,
  onClose,
  editing,
}: {
  open: boolean;
  onClose: () => void;
  editing?: Influencer | null;
}) {
  const { addInfluencer, updateInfluencer } = useAffiliateStore();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [codeEdited, setCodeEdited] = useState(false);
  const [commissionRate, setCommissionRate] = useState("12");
  const [status, setStatus] = useState<InfluencerStatus>("Active");
  const [city, setCity] = useState("Mumbai, MH");
  const [niche, setNiche] = useState("Automotive & Lifestyle");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setName(editing.name);
      setEmail(editing.email);
      setPhone(editing.phone);
      setInstagramUrl(editing.instagramUrl);
      setYoutubeUrl(editing.youtubeUrl);
      setReferralCode(editing.referralCode);
      setCodeEdited(true);
      setCommissionRate(String(editing.commissionRate));
      setStatus(editing.status);
      setCity(editing.city);
      setNiche(editing.niche);
      setNotes(editing.notes);
    } else {
      setName("");
      setEmail("");
      setPhone("");
      setInstagramUrl("");
      setYoutubeUrl("");
      setReferralCode(generateReferralCode(""));
      setCodeEdited(false);
      setCommissionRate("12");
      setStatus("Active");
      setCity("Mumbai, MH");
      setNiche("Automotive & Lifestyle");
      setNotes("");
    }
  }, [open, editing]);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!codeEdited && !editing) {
      setReferralCode(generateReferralCode(val));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      instagramUrl: instagramUrl.trim(),
      youtubeUrl: youtubeUrl.trim(),
      referralCode: referralCode.trim().toUpperCase(),
      commissionRate: Math.max(1, Math.min(50, Number(commissionRate) || 10)),
      status,
      city: city.trim() || "India",
      niche: niche.trim() || "Lifestyle",
      notes: notes.trim(),
    };

    if (editing) {
      updateInfluencer(editing.id, payload);
    } else {
      addInfluencer(payload);
    }
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editing ? "Edit Influencer" : "Add Influencer"}
      description="Create or update a D-Zone creator partner profile and commission rate."
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Full Name *
            </label>
            <Input
              required
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Aarav Deshmukh"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Email Address *
            </label>
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="creator@example.in"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Phone Number *
            </label>
            <Input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98200 00000"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Referral Code (Auto-generated, Editable) *
            </label>
            <div className="flex gap-1.5">
              <Input
                required
                value={referralCode}
                onChange={(e) => {
                  setCodeEdited(true);
                  setReferralCode(e.target.value.toUpperCase());
                }}
                className="font-mono uppercase"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setCodeEdited(false);
                  setReferralCode(generateReferralCode(name));
                }}
                title="Regenerate code"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Instagram Profile URL
            </label>
            <Input
              type="url"
              value={instagramUrl}
              onChange={(e) => setInstagramUrl(e.target.value)}
              placeholder="https://instagram.com/..."
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              YouTube Channel URL
            </label>
            <Input
              type="url"
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="https://youtube.com/@..."
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Commission Percentage (%) *
            </label>
            <Input
              type="number"
              min={1}
              max={50}
              required
              value={commissionRate}
              onChange={(e) => setCommissionRate(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Status *
            </label>
            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value as InfluencerStatus)}
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="Suspended">Suspended</option>
            </Select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#374151] mb-1">
            Internal Notes
          </label>
          <Textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Campaign focus, category preferences, or payout terms..."
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E5E7EB]">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            {editing ? "Save Changes" : "Create Influencer"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
