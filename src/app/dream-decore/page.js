'use client';

import ChildStoreRunner from '../../components/ChildStoreRunner';
import { DECORE_HTML } from '../../lib/decoreMarkup';

export default function DreamDecorePage() {
  return (
    <ChildStoreRunner
      title="Decore Dreams — Architectural Living & Studio Decor | By D-ZONE"
      cssHref="/decore/styles.css"
      dataSrc="/decore/decore-data.js"
      appSrc="/decore/app.js"
      markup={DECORE_HTML}
    />
  );
}
