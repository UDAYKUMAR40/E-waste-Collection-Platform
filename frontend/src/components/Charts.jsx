import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';

// Brand-friendly chart colours (all greens plus two neutrals).
const COLORS = ['#16A34A', '#064E3B', '#86EFAC', '#0F766E', '#94A3B8'];
const axis = { fontSize: 12, fill: '#64748B' };

// Draws a chart from a spec returned by the API:
//   { type: 'area' | 'bar' | 'pie', xKey, series: [{ key, label }], data: [...] }
export default function ChartCard({ spec, height = 260 }) {
  const { type, xKey, series, data, title } = spec;
  return (
    <div className="card p-5">
      <h3 className="mb-4 text-sm font-semibold text-ink">{title}</h3>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          {type === 'pie' ? (
            <PieChart>
              <Pie data={data} dataKey={series[0].key} nameKey={xKey} innerRadius={52} outerRadius={88} paddingAngle={2}>
                {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip />
              <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          ) : type === 'bar' ? (
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey={xKey} tick={axis} axisLine={false} tickLine={false} />
              <YAxis tick={axis} axisLine={false} tickLine={false} width={44} />
              <Tooltip cursor={{ fill: '#F4F8F5' }} />
              {series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.label} fill={COLORS[i]} radius={[3, 3, 0, 0]} />)}
            </BarChart>
          ) : (
            <AreaChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey={xKey} tick={axis} axisLine={false} tickLine={false} />
              <YAxis tick={axis} axisLine={false} tickLine={false} width={44} />
              <Tooltip />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              {series.map((s, i) => (
                <Area key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={COLORS[i]} fill={COLORS[i]} fillOpacity={i === 0 ? 0.18 : 0.08} strokeWidth={2} />
              ))}
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
