"use client";

import React, { useState } from "react";
import { ConfirmDialog } from "@/components/admin/ui/primitives";

interface Question {
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
}

/** Asks before something is deleted. Render `dialog` once in the page. */
export function useConfirm() {
  const [question, setQuestion] = useState<Question | null>(null);
  const dialog = question && (
    <ConfirmDialog
      open
      onClose={() => setQuestion(null)}
      onConfirm={() => {
        setQuestion(null);
        question.onConfirm();
      }}
      title={question.title}
      description={question.description}
      confirmLabel={question.confirmLabel ?? "Delete"}
      confirmVariant="danger"
    />
  );
  return { ask: setQuestion, dialog };
}
