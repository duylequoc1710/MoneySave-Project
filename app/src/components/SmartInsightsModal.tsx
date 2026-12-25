import { createPortal } from 'react-dom'
import { money } from '../lib.ts'
import { riseLabel, type SmartInsightsResult } from '../smartInsights.ts'

interface SmartInsightsModalProps {
  insights: SmartInsightsResult
  onClose: () => void
  onQuickBudget: (categoryId: number, suggestedLimit: number) => void
  onQuickTransferSaving: (amount: number) => void
  onOpenExpenseReport: () => void
}

const softBox = { padding: '12px 14px', borderRadius: 12, background: 'color-mix(in srgb, var(--fg) 5%, transparent)', fontSize: 14 }

/** Bảng số liệu: mỗi ý một dòng "nhãn – số", thay cho đoạn văn dài. */
const facts = (rows: Array<[label: string, value: string, cls?: string]>) => (
  <div className="si-facts">
    {rows.map(([label, value, cls]) => (
      <div key={label}>
        <span className="mut">{label}</span>
        <b className={cls}>{value}</b>
      </div>
    ))}
  </div>
)

const shortName = (name: string) => name.split(' › ').at(-1)

export default function SmartInsightsModal({
  insights,
  onClose,
  onQuickBudget,
  onQuickTransferSaving,
  onOpenExpenseReport,
}: SmartInsightsModalProps) {
  const { forecast, rises, net, weekly, topCat, hasHistory } = insights
  const maxWeekdayAvg = Math.max(...weekly.weekdayStats.map(s => s.avgAmount), 1)
  const paceColor =
    !hasHistory ? 'var(--info)' : forecast.paceStatus === 'overpace' ? 'var(--exp)' : forecast.paceStatus === 'watch' ? 'var(--warn)' : 'var(--inc)'

  return createPortal(
    <div className="period-report-overlay" style={{ zIndex: 55 }}>
      <div className="period-report-shell">
        <div className="ledger-topbar" style={{ marginBottom: 14 }}>
          <button type="button" className="close-pill-btn" onClick={onClose}>
            Đóng
          </button>
          <div style={{ textAlign: 'center' }}>
            <b style={{ fontSize: 17 }}>Smart Insights</b>
            <div className="mut" style={{ fontSize: 12 }}>
              Đến {insights.todayStr}
            </div>
          </div>
          <button
            type="button"
            className="close-pill-btn"
            onClick={() => {
              onClose()
              onOpenExpenseReport()
            }}
            style={{ fontSize: 13, padding: '6px 12px' }}
          >
            Báo cáo chi
          </button>
        </div>

        {/* 1. Dự báo cuối tháng */}
        <div className="card rp-hero ov-hero" style={{ cursor: 'default' }}>
          <small>Dự kiến chi cả tháng</small>
          <strong>~{money(forecast.projectedMonthExpense)}</strong>
          <b style={{ display: 'block', margin: '4px 0 14px', color: paceColor }}>{forecast.headline}</b>
          {hasHistory && (
            <div className="ov-pace">
              <span className="rp-track" aria-hidden>
                <span style={{ width: `${Math.min(100, forecast.spendProgressPct)}%`, background: paceColor }} />
                <i style={{ left: `${Math.min(99, forecast.usualProgressPct)}%` }} />
              </span>
              <span className="rp-line mut">
                <small>Đã chi {forecast.spendProgressPct}%</small>
                <small>Thường tới nay: {forecast.usualProgressPct}%</small>
              </span>
            </div>
          )}
          {facts([
            [`Đã chi (${forecast.elapsedDays}/${forecast.daysInMonth} ngày)`, money(forecast.thisMonthExpense)],
            ...(hasHistory
              ? ([
                  ['Thường tới ngày này', money(forecast.usualToDate)],
                  ['Thường cả tháng', money(forecast.baselineExpense)],
                ] as Array<[string, string]>)
              : []),
            ['Chi hằng ngày', `${money(forecast.dailyRate)}/ngày`],
            ...(forecast.largeThisMonth > 0 ? ([['Khoản lớn đã chi', money(forecast.largeThisMonth)]] as Array<[string, string]>) : []),
            ...(forecast.expectedLargeRemaining > 0
              ? ([['Khoản lớn có thể còn', `~${money(forecast.expectedLargeRemaining)}`]] as Array<[string, string]>)
              : []),
          ])}
          <small style={{ marginTop: 8 }}>
            Khoản lớn: từ {money(forecast.largeThreshold)}, không tính vào chi hằng ngày.
            {!hasHistory && ' Đây là ước tính thô vì chưa có tháng trước.'}
          </small>
        </div>

        {topCat.id > 0 && (
          <div className="card si-row">
            <span className="ico round" style={{ background: topCat.color + '28' }}>{topCat.icon}</span>
            <span className="rp-cat-body" style={{ gap: 0 }}>
              <small className="mut rp-name">Chi nhiều nhất · {topCat.pctOfMonth}%</small>
              <b className="rp-name">{shortName(topCat.name)}</b>
              <span style={{ whiteSpace: 'nowrap' }}>{money(topCat.amount)}</span>
            </span>
            <button type="button" className="btn" onClick={() => onQuickBudget(topCat.id, topCat.suggestedLimit)}>
              Hạn mức
            </button>
          </div>
        )}

        {/* 2. Nhóm chi tăng so với cùng kỳ */}
        <div className="rp-head">
          <b>Nhóm chi tăng</b>
          <small className="mut" style={{ fontSize: 13 }}>so với cùng kỳ</small>
        </div>
        {rises.map(r => (
          <div className="card" key={r.categoryId}>
            <div className="si-row" style={{ marginBottom: 12 }}>
              <span className="ico round" style={{ background: 'color-mix(in srgb, var(--warn) 16%, transparent)' }}>{r.categoryIcon}</span>
              <span className="rp-cat-body" style={{ gap: 0 }}>
                <b className="rp-name">{shortName(r.categoryName)}</b>
                <small style={{ color: 'var(--warn)' }}>
                  {riseLabel(r)} thường lệ
                </small>
              </span>
              <button type="button" className="btn" onClick={() => onQuickBudget(r.categoryId, r.suggestedLimit)}>
                Hạn mức
              </button>
            </div>
            {(
              [
                ['Tháng này', r.currentAmount, 'var(--warn)'],
                ['Thường lệ', r.usualAmount, 'var(--mut)'],
              ] as const
            ).map(([label, amount, color]) => (
              <div key={label} style={{ marginTop: 8 }}>
                <div className="rp-line" style={{ fontSize: 14, marginBottom: 4 }}>
                  <span className="mut">{label}</span>
                  <b>{money(amount)}</b>
                </div>
                <span className="rp-track" aria-hidden>
                  <span style={{ width: `${Math.max(2, (amount / r.currentAmount) * 100)}%`, background: color }} />
                </span>
              </div>
            ))}
          </div>
        ))}
        {rises.length === 0 && (
          <div className="card" style={{ fontSize: 14 }}>
            {!hasHistory
              ? 'Cần ít nhất 1 tháng dữ liệu trước để so sánh.'
              : forecast.elapsedDays < 5
                ? 'Từ ngày 05 trở đi sẽ so sánh (đầu tháng ít dữ liệu, dễ báo sai).'
                : 'Không có nhóm nào chi cao bất thường.'}
          </div>
        )}

        {/* 3. Thu – chi tháng này */}
        <div className="rp-head">
          <b>Thu chi tháng này</b>
        </div>
        <div className="card">
          {net.hasIncome
            ? facts([
                ['Tiền vào', money(net.income), 'inc'],
                ['Đã chi', money(net.expense)],
                ['Hiện còn', money(net.netSoFar), net.netSoFar >= 0 ? '' : 'exp'],
                [net.projectedNet >= 0 ? 'Dự kiến dư' : 'Dự kiến thiếu', `~${money(Math.abs(net.projectedNet))}`, net.projectedNet >= 0 ? 'inc' : 'exp'],
              ])
            : <div style={softBox}>{net.copy}</div>}
          {net.suggestedSaving > 0 && (
            <button
              type="button"
              className="btn pri"
              style={{ width: '100%', marginTop: 12 }}
              onClick={() => {
                onClose()
                onQuickTransferSaving(net.suggestedSaving)
              }}
            >
              Chuyển {money(net.suggestedSaving)} vào {net.savingFundName}
            </button>
          )}
        </div>

        {/* 4. Nhịp chi trong tuần */}
        <div className="rp-head">
          <b>Nhịp chi trong tuần</b>
          <small className="mut" style={{ fontSize: 13 }}>trừ khoản lớn</small>
        </div>
        <div className="card">
          <b style={{ display: 'block', marginBottom: 12 }}>
            {weekly.weekendMultiplier >= 1.3 ? `Cuối tuần chi gấp ${weekly.weekendMultiplier} lần ngày thường` : 'Chi khá đều giữa ngày thường và cuối tuần'}
          </b>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: 6,
              alignItems: 'end',
              height: 110,
              padding: '12px 8px 6px',
              background: 'color-mix(in srgb, var(--fg) 4%, transparent)',
              borderRadius: 14,
            }}
          >
            {weekly.weekdayStats.map(st => (
              <div key={st.shortLabel} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
                <div
                  title={`${st.fullLabel}: TB ${money(st.avgAmount)}/ngày`}
                  style={{
                    width: '100%',
                    maxWidth: 28,
                    height: `${Math.max(8, Math.round((st.avgAmount / maxWeekdayAvg) * 100))}%`,
                    background: st.avgAmount > 0 ? (st.isWeekend ? 'var(--warn)' : 'var(--acc)') : 'var(--bar-track)',
                    border: st.avgAmount > 0 ? 'none' : '1px solid var(--bar-bd)',
                    borderRadius: '6px 6px 3px 3px',
                  }}
                />
                <span style={{ fontSize: 12, fontWeight: st.isWeekend ? 700 : 500, color: st.isWeekend ? 'var(--warn)' : 'var(--mut)', marginTop: 5 }}>
                  {st.shortLabel}
                </span>
              </div>
            ))}
          </div>
          {facts([
            ['Ngày thường', `${money(weekly.avgWeekdaySpend)}/ngày`],
            ['Cuối tuần', `${money(weekly.avgWeekendSpend)}/ngày`],
            ['Chi nhiều nhất', weekly.peakDayLabel],
          ])}
        </div>
      </div>
    </div>,
    document.body,
  )
}
