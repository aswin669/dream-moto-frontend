'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/** A password box with an eye button that shows or hides what was typed. */
export default function PasswordInput(props) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="dz-password">
      <input {...props} type={visible ? 'text' : 'password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} aria-controls={props.id} onClick={() => setVisible((v) => !v)}>
        <Icon size={20} aria-hidden="true" />
      </button>
    </div>
  );
}
