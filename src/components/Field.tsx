import React from 'react';

export function Card({ children }: { children: React.ReactNode }) {
  return <section className="card">{children}</section>;
}

export function RadioGroup({ title, required = true, value, options, onChange }: {
  title: string; required?: boolean; value: string; options: string[]; onChange: (v: string) => void;
}) {
  return <Card><h3>{title} {required && <span>*</span>}</h3><div className="options">{options.map(o => <label key={o} className="option"><input type="radio" checked={value === o} onChange={() => onChange(o)} />{o}</label>)}</div></Card>;
}

export function CheckboxGroup({ title, required = true, values, options, extraOption, onChange }: {
  title: string; required?: boolean; values: string[]; options: string[]; extraOption?: string; onChange: (v: string[]) => void;
}) {
  const toggle = (opt: string) => {
    if (extraOption && opt === extraOption) return onChange(values.includes(opt) ? [] : [opt]);
    const clean = extraOption ? values.filter(v => v !== extraOption) : values;
    onChange(clean.includes(opt) ? clean.filter(v => v !== opt) : [...clean, opt]);
  };
  const all = extraOption ? [...options, extraOption] : options;
  return <Card><h3>{title} {required && <span>*</span>}</h3><div className="options">{all.map(o => <label key={o} className="option"><input type="checkbox" checked={values.includes(o)} onChange={() => toggle(o)} />{o}</label>)}</div></Card>;
}

export function SelectField({ title, value, options, onChange }: { title: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return <Card><h3>{title} <span>*</span></h3><select value={value} onChange={e => onChange(e.target.value)}><option value="">Elige</option>{options.map(o => <option key={o} value={o}>{o}</option>)}</select></Card>;
}
