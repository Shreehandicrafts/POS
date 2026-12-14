import { useEffect, useState } from 'react';
import { supabase } from '../supabase/client';
import { Package, Download, AlertCircle, Loader } from 'lucide-react';
import { fmt } from '../utils/helpers';

export default function PublicInvoice() {
  const [bill, setBill] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Get invoiceNo from URL ?inv=SH-00123
  const params = new URLSearchParams(window.location.search);
  const invoiceNo = params.get('inv');

  useEffect(() => {
    async function load() {
      if (!invoiceNo) {
        setError('No invoice number provided.');
        setLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('bills')
          .select('*')
          .eq('invoice_no', invoiceNo)
          .single();

        if (error || !data) {
          setError('Invoice not found. It may have been deleted or the link is expired.');
        } else {
          setBill(data);
        }
      } catch (err) {
        setError('Failed to load invoice. Please try again later.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [invoiceNo]);

  if (loading) {
    return (
      <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100vh', flexDirection:'column', gap:16, background:'#1a1408' }}>
        <Loader className="animate-spin" size={40} color="#c9a84c" />
        <div style={{ color:'#c9a84c', fontFamily:'Cinzel, serif' }}>Loading Secure Invoice...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: 20, display:'flex', alignItems:'center', justifyContent:'center', height:'90vh', textAlign:'center', background:'#1a1408' }}>
        <div className="card" style={{ maxWidth: 400, border:'1px solid rgba(224,82,82,0.3)' }}>
          <AlertCircle size={48} color="#e05252" style={{ margin:'0 auto 16px' }} />
          <h2 style={{ color:'#e05252', marginBottom:12 }}>Access Denied</h2>
          <p style={{ color:'var(--text-secondary)', fontSize:'0.9rem' }}>{error}</p>
          <button className="btn btn-outline" style={{ marginTop:20, width:'100%' }} onClick={() => window.location.href='/'}>Return to Home</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight:'100vh', background:'#1a1408', color:'white', padding:'40px 20px' }}>
      <div style={{ maxWidth: 600, margin: '0 auto' }}>
        
        {/* Brand Header */}
        <div style={{ textAlign:'center', marginBottom:40 }}>
          <div style={{ fontSize:'2rem', fontWeight:700, color:'#c9a84c', letterSpacing:'0.1em', fontFamily:'Cinzel, serif' }}>SHREE HANDICRAFTS</div>
          <div style={{ fontSize:'0.7rem', color:'#8a7040', letterSpacing:'0.3em', marginTop:4, textTransform:'uppercase' }}>Digital Invoice System</div>
        </div>

        {/* Bill Summary Card */}
        <div className="card" style={{ background:'rgba(255,255,255,0.03)', backdropFilter:'blur(10px)', border:'1px solid rgba(201,168,76,0.2)' }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
            <div>
              <div style={{ fontSize:'0.7rem', color:'var(--text-muted)', textTransform:'uppercase' }}>Invoice Number</div>
              <div style={{ fontSize:'1.4rem', fontWeight:700, color:'#c9a84c' }}>{bill.invoice_no}</div>
            </div>
            <div style={{ textAlign:'right' }}>
              <div style={{ fontSize:'0.7rem', color:'var(--text-muted)', textTransform:'uppercase' }}>Bill Amount</div>
              <div style={{ fontSize:'1.4rem', fontWeight:700, color:'white' }}>{fmt(bill.grand_total)}</div>
            </div>
          </div>

          <div style={{ background:'rgba(201,168,76,0.05)', borderRadius:8, padding:20, marginBottom:24 }}>
            <div style={{ fontSize:'0.85rem', color:'var(--text-secondary)', marginBottom:8 }}>Customer: <strong>{bill.customer_name || 'Walk-in'}</strong></div>
            <div style={{ fontSize:'0.85rem', color:'var(--text-secondary)' }}>Date: <strong>{new Date(bill.created_at).toLocaleDateString('en-IN', { day:'2-digit', month:'long', year:'numeric' })}</strong></div>
          </div>

          {/* Action Button */}
          <button 
            className="btn btn-gold w-full" 
            style={{ padding:'16px', fontSize:'1rem', justifyContent:'center', opacity: bill.pdf_url ? 1 : 0.6, cursor: bill.pdf_url ? 'pointer' : 'not-allowed' }}
            onClick={async () => {
              if (!bill.pdf_url) return alert('Digital PDF copy not yet available for this invoice.');
              try {
                // Fetch as blob to allow custom filename download
                const response = await fetch(bill.pdf_url);
                const blob = await response.blob();
                const url = URL.createObjectURL(blob);
                const fname = `${bill.customer_name ? bill.customer_name.replace(/[^a-zA-Z0-9 -]/g, '') + ' ' : ''}${bill.invoice_no} Shree Handicrafts.pdf`;
                
                // 1. Force Download with Custom Name
                const a = document.createElement('a');
                a.href = url;
                a.download = fname;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);

                // Cleanup object URL
                setTimeout(() => URL.revokeObjectURL(url), 60000);
              } catch (err) {
                console.error('PDF Action Error:', err);
                window.open(bill.pdf_url, '_blank'); // Fallback to raw URL
              }
            }}
            disabled={!bill.pdf_url}
          >
            <Download size={20} style={{ marginRight:10 }} /> 
            {bill.pdf_url ? 'View / Download Official PDF' : 'PDF Currently Unavailable'}
          </button>
          
          <div style={{ textAlign:'center', marginTop:16, fontSize:'0.75rem', color:'var(--text-muted)' }}>
            This is a secure link generated by Shree Handicrafts. 
          </div>
        </div>

        <div style={{ textAlign:'center', marginTop:60 }}>
          <div style={{ color:'rgba(201,168,76,0.4)', fontSize:'2.5rem' }}><Package style={{ margin:'0 auto' }} /></div>
          <div style={{ fontStyle:'italic', color:'#8a7040', marginTop:10, fontSize:'0.9rem' }}>"Brings positive vibes to your home"</div>
        </div>

      </div>
    </div>
  );
}
