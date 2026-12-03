import React, { useRef, useState } from 'react';
import { useStore } from '../store.js';
import { api, RM, CAT } from '../api.js';
import { Modal } from './ui.jsx';
import { Ico, CatIco } from '../art.jsx';

/** Shrinks a photo to max 1600px JPEG so it uploads fast and fits the vision model. */
function toDataUrl(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.88));
    };
    img.onerror = () => reject(new Error('That file is not an image I can read.'));
    img.src = url;
  });
}

export default function ReceiptScanner({ onClose, onDone }) {
  const { refresh, toast } = useStore();
  const [image, setImage] = useState(null);
  const [stage, setStage] = useState('pick'); // pick | scanning | done
  const [status, setStatus] = useState('');
  const [result, setResult] = useState(null);
  const [mode, setMode] = useState('items');
  const [drag, setDrag] = useState(false);
  const [removed, setRemoved] = useState({});
  const fileRef = useRef(null);

  const pick = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast('Please choose a photo (JPG/PNG) of the receipt.', 'error'); return; }
    try {
      const dataUrl = await toDataUrl(file);
      setImage(dataUrl);
      scan(dataUrl);
    } catch (e) { toast(e.message, 'error'); }
  };

  const scan = async (dataUrl) => {
    setStage('scanning');
    setStatus('Kiki is reading your receipt with ILMU Vision…');
    try {
      const r = await api.receipt({ image: dataUrl, record: mode });
      finish(r);
    } catch (e) {
      // Fallback: OCR in the browser, then ILMU structures the text
      try {
        setStatus('Vision was busy, switching to on-device OCR… (first time downloads ~10MB)');
        const { default: Tesseract } = await import('tesseract.js');
        const { data } = await Tesseract.recognize(dataUrl, 'eng', {
          logger: (m) => m.status === 'recognizing text' && setStatus(`Reading text… ${Math.round(m.progress * 100)}%`),
        });
        if (!data.text || data.text.trim().length < 8) throw new Error('Could not find any text in that photo.');
        setStatus('Organising items with ILMU…');
        const r = await api.receipt({ text: data.text, record: mode });
        finish(r);
      } catch (e2) {
        setStage('pick');
        toast(`Scan failed: ${e2.message || e.message}`, 'error');
      }
    }
  };

  const finish = (r) => {
    setResult(r);
    setStage('done');
    refresh();
    if (r.recorded.length && onDone) onDone(r);
  };

  const undo = async (t) => {
    try {
      await api.deleteTx(t.id);
      setRemoved((x) => ({ ...x, [t.id]: true }));
      refresh();
    } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <Modal onClose={onClose}>
      <div className="row between mb">
        <h2><Ico name="camera" /> Receipt Scanner</h2>
        <button className="icon-btn" onClick={onClose}>✕</button>
      </div>

      {stage === 'pick' && (
        <>
          <div className="row mb">
            <div className="type-toggle">
              <button className={mode === 'items' ? 'on' : ''} onClick={() => setMode('items')}>Record each item</button>
              <button className={mode === 'total' ? 'on' : ''} onClick={() => setMode('total')}>Record total only</button>
            </div>
          </div>
          <div className={`dropzone ${drag ? 'drag' : ''}`} onClick={() => fileRef.current.click()}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}>
            <div style={{ fontSize: 46 }}>🧾</div>
            <h3>Drop a receipt, invoice or bill</h3>
            <div className="small muted bold">or tap to take a photo / choose a file · items and categories are extracted automatically</div>
          </div>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => pick(e.target.files[0])} />
        </>
      )}

      {stage === 'scanning' && (
        <div>
          <div className="scan-preview">{image && <img src={image} alt="receipt" />}<div className="scanline" /></div>
          <div className="center bold mt">{status}</div>
        </div>
      )}

      {stage === 'done' && result && (
        <div>
          <div className="receipt-paper">
            <div className="center bold" style={{ fontSize: 16 }}>{result.merchant || 'RECEIPT'}</div>
            <div className="center tiny">{result.date} · read by {result.engine}</div>
            <div style={{ borderTop: '1px dashed #999', margin: '10px 0' }} />
            {result.items.map((it, i) => (
              <div key={i} className="row between" style={{ padding: '3px 0' }}>
                <span><CatIco cat={it.category} fallback={CAT[it.category]?.emoji} /> {it.name}</span><span>{it.price.toFixed(2)}</span>
              </div>
            ))}
            <div style={{ borderTop: '1px dashed #999', margin: '10px 0' }} />
            {result.discount > 0 && <div className="row between"><span>DISCOUNT</span><span>-{result.discount.toFixed(2)}</span></div>}
            {result.tax > 0 && <div className="row between"><span>TAX / SERVICE</span><span>{result.tax.toFixed(2)}</span></div>}
            <div className="row between bold"><span>TOTAL</span><span>{RM(result.total || result.itemsSum)}</span></div>
          </div>
          <h4 className="mt" style={{ marginTop: 24 }}>✓ Auto-recorded ({result.recorded.length})</h4>
          {result.recorded.map((t) => (
            <div key={t.id} className="tx" style={{ opacity: removed[t.id] ? 0.4 : 1 }}>
              <div className="em" style={{ background: (CAT[t.category]?.color || '#ddd') + '99' }}><CatIco cat={t.category} fallback={t.emoji} /></div>
              <div className="info"><b>{t.note}</b><span className="tiny muted">{t.category}</span></div>
              <div className="amt">{RM(t.amount)}</div>
              {!removed[t.id] ? <button className="icon-btn" title="Undo" onClick={() => undo(t)}>↩</button> : <span className="tiny">removed</span>}
            </div>
          ))}
          <div className="row mt">
            <button className="btn" onClick={() => { setStage('pick'); setResult(null); setImage(null); setRemoved({}); }}>Scan another</button>
            <button className="btn primary" onClick={onClose}>Done</button>
          </div>
        </div>
      )}
    </Modal>
  );
}
