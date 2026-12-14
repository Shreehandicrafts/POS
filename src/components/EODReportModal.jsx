import { useEffect, useState, useMemo } from 'react';
import { useStore } from '../store/useStore';
import Modal from './Modal';
import { fmt } from '../utils/helpers';
import { TrendingDown, Printer, Sparkles, CheckCircle } from 'lucide-react';

export default function EODReportModal() {
  const activeAction = useStore((s) => s.activeAction);
  const clearActiveAction = useStore((s) => s.clearActiveAction);
  const getDashData = useStore((s) => s.getDashData);
  const [data, setData] = useState(null);

  useEffect(() => {
    if (activeAction?.type === 'EOD_REPORT') {
      setData(getDashData());
      clearActiveAction();
    }
  }, [activeAction, getDashData, clearActiveAction]);

  const summaryText = useMemo(() => {
    if (!data) return '';
    const { todaySales, todayExpenses, todayProfit, todayBillCount, topSellers, lowStockCount } = data;
    
    let text = `Today was a `;

    if (todaySales > 10000) {
      text += `fantastic day! `;
    } else if (todaySales > 0) {
      text += `solid day. `;
    } else {
      text += `quiet day. `;
    }

    if (todaySales > 0) {
      text += `You processed ${todayBillCount} orders, bringing in a total revenue of ${fmt(todaySales)}. `;
      if (todayExpenses > 0) {
        text += `After deducting your daily expenses of ${fmt(todayExpenses)}, your estimated net profit is ${fmt(todayProfit)}. `;
      }
      if (topSellers && topSellers.length > 0) {
        text += `Your most popular item today was the ${topSellers[0].name}, moving ${topSellers[0].qty} units. `;
      }
    } else {
      text += `No sales were recorded today. `;
    }

    if (lowStockCount > 0) {
      text += `Please note, you have ${lowStockCount} items running critically low on stock that need attention tomorrow.`;
    } else {
      text += `Your inventory is looking healthy with no immediate restock alerts!`;
    }

    return text;
  }, [data]);

  if (!data) return null;

  const handlePrint = () => {
    window.print();
  };

  const { todaySales, todayExpenses, todayBillCount } = data;
  const netCash = todaySales - todayExpenses;

  return (
    <Modal title="End-Of-Day (Z-Report)" onClose={() => setData(null)} size="md">
      <div className="modal-body eod-report-body" style={{ padding: '24px' }}>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: '16px', marginBottom: '20px' }}>
          <div>
            <div style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-primary)' }}>Daily Operations Wrap-up</div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</div>
          </div>
          <div style={{ background: 'var(--gold)', color: 'var(--bg-card)', padding: '6px 12px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <CheckCircle size={14} /> DAY CLOSED
          </div>
        </div>

        {/* AI Insight Paragraph */}
        <div style={{ background: 'rgba(212, 175, 55, 0.05)', border: '1px solid rgba(212, 175, 55, 0.2)', padding: '16px', borderRadius: '12px', marginBottom: '24px', display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
          <Sparkles size={24} color="var(--gold)" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ fontSize: '0.9rem', lineHeight: '1.6', color: 'var(--text-secondary)' }}>
            {summaryText}
          </div>
        </div>

        {/* Z-Report Math */}
        <div style={{ background: 'var(--bg-card2)', border: '1px solid var(--border)', borderRadius: '12px', overflow: 'hidden' }}>
          <div style={{ background: 'rgba(255,255,255,0.02)', padding: '12px 16px', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', borderBottom: '1px solid var(--border)' }}>
            Financial Breakdown
          </div>
          <div style={{ padding: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Gross Sales ({todayBillCount} orders)</span>
              <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{fmt(todaySales)}</span>
            </div>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
              <span style={{ color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '6px' }}><TrendingDown size={14} /> Expenses Logged</span>
              <span style={{ fontWeight: 700, color: 'var(--danger)' }}>- {fmt(todayExpenses)}</span>
            </div>

            <div style={{ height: '1px', background: 'var(--border)', margin: '16px 0' }} />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>Net Cash In Drawer</span>
              <span style={{ fontWeight: 700, fontSize: '1.2rem', color: netCash >= 0 ? 'var(--gold)' : 'var(--danger)' }}>
                {fmt(netCash)}
              </span>
            </div>
          </div>
        </div>

      </div>
      <div className="modal-footer" style={{ borderTop: '1px solid var(--border)', paddingTop: '16px', display: 'flex', justifyContent: 'space-between' }}>
        <button className="btn btn-outline" onClick={() => handlePrint()}>
          <Printer size={16} /> Print Report
        </button>
        <button className="btn btn-gold" onClick={() => setData(null)}>
          Acknowledge & Close
        </button>
      </div>
    </Modal>
  );
}
