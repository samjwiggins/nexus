import React, { useMemo } from 'react';
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, ReferenceLine, Area,
} from 'recharts';
import { useActiveProject } from '../../store/projectStore';
import { Card, CardHeader, CardBody, SectionTitle, Table, Thead, Th, Td, Tr } from '../ui';
import { formatCurrency, formatMonthYear } from '../../utils/formatting';

export default function CashFlow() {
  const project = useActiveProject();
  if (!project) return null;

  const { months } = project.cashflow;

  const chartData = useMemo(() => {
    let runningBalance = project.cashflow.equityInput;
    return months.map(m => {
      const totalOut = m.landCost + m.buildCost + m.professionalFees + m.financeInterest + m.otherCosts;
      const totalIn  = m.salesProceeds + m.fundingDrawdown;
      const net      = totalIn - totalOut;
      runningBalance += net;
      return {
        month: m.month,
        label: formatMonthYear(m.month),
        out:   -totalOut,
        in:    totalIn,
        net,
        balance: runningBalance,
        land:    -m.landCost,
        build:   -m.buildCost,
        fees:    -m.professionalFees,
        finance: -m.financeInterest,
        other:   -m.otherCosts,
        sales:   m.salesProceeds,
        drawdown:m.fundingDrawdown,
      };
    });
  }, [months, project.cashflow.equityInput]);

  const peakDebt = Math.min(...chartData.map(d => d.balance));
  const peakDebtMonth = chartData.find(d => d.balance === peakDebt);

  const totalIn   = months.reduce((s, m) => s + m.salesProceeds + m.fundingDrawdown, 0);
  const totalOut  = months.reduce((s, m) => s + m.landCost + m.buildCost + m.professionalFees + m.financeInterest + m.otherCosts, 0);

  return (
    <div className="space-y-5">
      {/* KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Equity Input',    value: formatCurrency(project.cashflow.equityInput, true),   colour: 'text-brand-600' },
          { label: 'Total Cost Out',  value: formatCurrency(totalOut, true),                       colour: 'text-red-500' },
          { label: 'Total Proceeds',  value: formatCurrency(totalIn, true),                        colour: 'text-emerald-600' },
          { label: 'Peak Debt',       value: peakDebt < 0 ? formatCurrency(Math.abs(peakDebt), true) : '—', colour: 'text-orange-600' },
        ].map(k => (
          <Card key={k.label}>
            <CardBody>
              <p className="text-xs text-slate-500">{k.label}</p>
              <p className={`text-xl font-bold mt-1 ${k.colour}`}>{k.value}</p>
              {k.label === 'Peak Debt' && peakDebtMonth && (
                <p className="text-xs text-slate-400 mt-0.5">{formatMonthYear(peakDebtMonth.month)}</p>
              )}
            </CardBody>
          </Card>
        ))}
      </div>

      {/* Cash Flow Chart */}
      <Card>
        <CardHeader><span className="text-sm font-semibold text-slate-700">Monthly Cash Flow & Running Balance (S-Curve)</span></CardHeader>
        <CardBody>
          <ResponsiveContainer width="100%" height={380}>
            <ComposedChart data={chartData} margin={{ top: 10, right: 20, bottom: 20, left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="label" tick={{ fontSize: 10 }} angle={-45} textAnchor="end" interval={2} height={60} />
              <YAxis yAxisId="bars" tickFormatter={v => `£${(Math.abs(v) / 1_000).toFixed(0)}k`} tick={{ fontSize: 10 }} />
              <YAxis yAxisId="line" orientation="right" tickFormatter={v => `£${(v / 1_000_000).toFixed(1)}m`} tick={{ fontSize: 10 }} />
              <Tooltip
                formatter={(value: number | string | undefined, name: string | undefined) => [formatCurrency(Math.abs(Number(value ?? 0))), name ?? '']}
                labelStyle={{ fontWeight: 600, fontSize: 12 }}
                contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 11 }}
              />
              <Legend iconSize={10} wrapperStyle={{ fontSize: 11, paddingTop: 12 }} />
              <ReferenceLine yAxisId="bars" y={0} stroke="#94a3b8" strokeWidth={1} />
              <Bar yAxisId="bars" dataKey="in"  name="Cash In"  fill="#10b981" opacity={0.8} radius={[2, 2, 0, 0]} stackId="a" />
              <Bar yAxisId="bars" dataKey="out" name="Cash Out" fill="#ef4444" opacity={0.8} radius={[0, 0, 2, 2]} stackId="b" />
              <Area yAxisId="line" type="monotone" dataKey="balance" name="Running Balance" stroke="#6366f1" fill="#ede9fe" fillOpacity={0.3} strokeWidth={2.5} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </CardBody>
      </Card>

      {/* Monthly Detail Table */}
      <Card>
        <CardHeader><span className="text-sm font-semibold text-slate-700">Monthly Cash Flow Detail</span></CardHeader>
        <Table>
          <Thead>
            <tr>
              <Th>Month</Th>
              <Th right>Land</Th>
              <Th right>Build</Th>
              <Th right>P. Fees</Th>
              <Th right>Finance</Th>
              <Th right>Other</Th>
              <Th right>Sales</Th>
              <Th right>Drawdown</Th>
              <Th right>Net</Th>
              <Th right>Balance</Th>
            </tr>
          </Thead>
          <tbody>
            {chartData.map(row => (
              <Tr key={row.month}>
                <Td className="text-slate-600 font-medium">{row.label}</Td>
                <Td right>{row.land  ? formatCurrency(Math.abs(row.land))   : '—'}</Td>
                <Td right>{row.build ? formatCurrency(Math.abs(row.build))  : '—'}</Td>
                <Td right>{row.fees  ? formatCurrency(Math.abs(row.fees))   : '—'}</Td>
                <Td right>{row.finance ? formatCurrency(Math.abs(row.finance)) : '—'}</Td>
                <Td right>{row.other  ? formatCurrency(Math.abs(row.other))   : '—'}</Td>
                <Td right className="text-emerald-600 font-medium">{row.sales  ? formatCurrency(row.sales)    : '—'}</Td>
                <Td right className="text-blue-600 font-medium">{row.drawdown ? formatCurrency(row.drawdown) : '—'}</Td>
                <Td right>
                  <span className={row.net >= 0 ? 'text-emerald-600 font-semibold' : 'text-red-500 font-semibold'}>
                    {row.net >= 0 ? '+' : ''}{formatCurrency(row.net)}
                  </span>
                </Td>
                <Td right>
                  <span className={row.balance >= 0 ? 'text-slate-700 font-semibold' : 'text-red-600 font-bold'}>
                    {formatCurrency(row.balance)}
                  </span>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
