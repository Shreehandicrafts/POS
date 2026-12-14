import { useState } from 'react';
import { useStore } from '../store/useStore';
import { Settings as SettingsIcon, Store, Image as ImageIcon, Palette, Smartphone, Moon, Sun, Save, Eye, EyeOff } from 'lucide-react';

export default function Settings() {
  const settings    = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const bills       = useStore((s) => s.bills);
  const expenses    = useStore((s) => s.expenses);
  const [form, setForm]       = useState({ ...settings });
  const setField = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleLogoUpload = (e) => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setField('logo', ev.target.result);
    reader.readAsDataURL(file);
  };

  const handleQrUpload = (e) => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setField('upiQr', ev.target.result);
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    setSettings(form);
    alert('✓ Settings saved successfully!');
  };

  return (
    <div>
      <div className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <SettingsIcon size={28} /> Settings
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(450px, 1fr))', gap: '24px', alignItems: 'start', marginTop: 20 }}>
        
        {/* Left Column: Shop Info */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="card">
            <div className="card-header"><Store size={18} style={{ marginRight: 8 }} /> Shop Information</div>
            <div className="form-group">
              <label className="form-label">Shop Name</label>
              <input className="form-control" value={form.shopName||''} onChange={e=>setField('shopName',e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Tagline</label>
              <input className="form-control" value={form.tagline||''} onChange={e=>setField('tagline',e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Address</label>
              <textarea className="form-control" rows={3} value={form.address||''} onChange={e=>setField('address',e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Phone Number</label>
              <input className="form-control" value={form.phone||''} onChange={e=>setField('phone',e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">GSTIN (Tax ID)</label>
              <input className="form-control" value={form.gstin||''} onChange={e=>setField('gstin',e.target.value)} placeholder="e.g. 36ABCDE1234F1Z9" />
            </div>
            <div className="form-group">
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                <input 
                  type="checkbox" 
                  checked={form.showGstin !== false}
                  onChange={e=>setField('showGstin', e.target.checked)}
                  style={{ width: 18, height: 18, cursor: 'pointer' }}
                />
                <span>Show GSTIN on Bills</span>
              </label>
            </div>
          </div>
          
          <button className="btn btn-gold" style={{ padding:'14px 36px', width: 'fit-content' }} onClick={handleSave}>
            <Save size={18} /> Save All Settings
          </button>
        </div>

        {/* Right Column: Logo, Reports, Appearance */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Logo & QR */}
          <div className="card">
            <div className="card-header" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><ImageIcon size={18} /> Logo & Payment QR</div>
            <div className="form-row">
              <div>
                <div className="form-label" style={{ marginBottom:8 }}>Shop Logo</div>
                <label style={{ cursor:'pointer' }}>
                  <div className="image-upload-area" style={{ height:120, width:120, borderRadius: '50%', border: '2px solid var(--gold)', background: 'white', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', overflow: 'hidden', margin: '0 auto' }}>
                    {form.logo ? <img src={form.logo} alt="Logo" style={{ width:'100%', height:'100%', objectFit:'cover' }} />
                      : <><ImageIcon size={28} /><span style={{ fontSize:'0.72rem', color:'var(--text-muted)', marginTop:6 }}>Logo</span></>}
                  </div>
                  <input type="file" accept="image/*" style={{ display:'none' }} onChange={handleLogoUpload} />
                </label>
                {form.logo && <button className="btn btn-danger btn-sm" style={{ width:'100%', marginTop:8, justifyContent:'center' }} onClick={()=>setField('logo',null)}>Remove Logo</button>}
              </div>
              <div>
                <div className="form-label" style={{ marginBottom:8, textAlign: 'center' }}>UPI QR Code</div>
                <label style={{ cursor:'pointer' }}>
                  <div className="image-upload-area" style={{ height:120, width:120, borderRadius: 12, border: '1px solid var(--border)', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', overflow: 'hidden', margin: '0 auto' }}>
                    {form.upiQr ? <img src={form.upiQr} alt="UPI QR" style={{ width:'100%', height:'100%', objectFit:'contain' }} />
                      : <><Smartphone size={28} /><span style={{ fontSize:'0.72rem', color:'var(--text-muted)', marginTop:6 }}>QR Code</span></>}
                  </div>
                  <input type="file" accept="image/*" style={{ display:'none' }} onChange={handleQrUpload} />
                </label>
                {form.upiQr && <button className="btn btn-danger btn-sm" style={{ width:'100%', marginTop:8, justifyContent:'center' }} onClick={()=>setField('upiQr',null)}>Remove QR</button>}
              </div>
            </div>
          </div>

          {/* Appearance */}
          <div className="card">
            <div className="card-header" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Palette size={18} /> Appearance</div>
            <div className="flex gap-3">
              <button className={`btn ${form.theme==='dark'?'btn-gold':'btn-outline'} btn-sm`} onClick={()=>setField('theme','dark')}><Moon size={14} /> Dark</button>
              <button className={`btn ${form.theme==='light'?'btn-gold':'btn-outline'} btn-sm`} onClick={()=>setField('theme','light')}><Sun size={14} /> Light</button>
            </div>
            <div style={{ marginTop:10, fontSize:'0.72rem', color:'var(--text-muted)' }}>Theme applies after saving.</div>
          </div>
        </div>
      </div>
    </div>
  );
}
