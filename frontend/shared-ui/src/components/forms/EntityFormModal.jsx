import React, { useEffect, useState } from 'react';
import { Button } from '../ui/Button';
import { Modal } from '../ui/overlays';
import { Checkbox, DatePicker, FormField, Input, Select, Textarea } from './fields';

/**
 * A modal form built from field definitions, for the many simple create/edit
 * dialogs in the admin portal.
 *
 * fields: [{
 *   name, label, type: 'text' | 'number' | 'select' | 'date' | 'datetime' | 'time' | 'textarea' | 'checkbox',
 *   options?, required?, hint?, placeholder?, min?, max?, full? (span both columns),
 *   validate?(value, values) => error string | null, transform?(value) => value,
 *   render?(value, setValue) for type 'custom' (e.g. a picker component)
 * }]
 * onSubmit(values) receives typed values (numbers as numbers, empty optional fields removed).
 */
export function EntityFormModal({ open, onClose, title, fields, initial = {}, onSubmit, submitLabel = 'Save', loading = false, size = 'md' }) {
  const [values, setValues] = useState({});
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    const start = {};
    fields.forEach((f) => { start[f.name] = initial[f.name] ?? (f.type === 'checkbox' ? false : ''); });
    setValues(start);
    setTouched(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const errorFor = (f) => {
    const v = values[f.name];
    if (f.required && (v === '' || v == null)) return 'Required';
    if (f.type === 'number' && v !== '' && v != null) {
      const n = Number(v);
      if (Number.isNaN(n)) return 'Enter a number';
      if (f.min != null && n < f.min) return `Minimum ${f.min}`;
      if (f.max != null && n > f.max) return `Maximum ${f.max}`;
    }
    return f.validate ? f.validate(v, values) : null;
  };
  const errors = Object.fromEntries(fields.map((f) => [f.name, errorFor(f)]));
  const hasErrors = Object.values(errors).some(Boolean);

  const submit = (e) => {
    e?.preventDefault();
    setTouched(true);
    if (hasErrors) return;
    const out = {};
    fields.forEach((f) => {
      let v = values[f.name];
      if (v === '' && !f.required) return;
      if (f.type === 'number') v = Number(v);
      if (f.transform) v = f.transform(v);
      out[f.name] = v;
    });
    onSubmit(out);
  };

  const set = (name, v) => setValues((s) => ({ ...s, [name]: v }));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size={size}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>Cancel</Button>
          <Button type="submit" form="entity-form" loading={loading}>{submitLabel}</Button>
        </>
      }
    >
      <form id="entity-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        {fields.map((f) => {
          const common = { value: values[f.name] ?? '', onChange: (e) => set(f.name, e.target.value), placeholder: f.placeholder };
          let control;
          if (f.type === 'custom') control = f.render(values[f.name] ?? '', (v) => set(f.name, v));
          else if (f.type === 'select') control = <Select {...common} options={f.options || []} placeholder={f.required ? 'Select…' : '—'} />;
          else if (f.type === 'textarea') control = <Textarea {...common} rows={f.rows || 4} />;
          else if (f.type === 'date') control = <DatePicker {...common} />;
          else if (f.type === 'datetime') control = <DatePicker withTime {...common} />;
          else if (f.type === 'time') control = <Input type="time" {...common} />;
          else if (f.type === 'number') control = <Input type="number" min={f.min} max={f.max} step={f.step || 'any'} {...common} />;
          else if (f.type === 'checkbox') {
            return (
              <div key={f.name} className={`flex items-end pb-2 ${f.full ? 'sm:col-span-2' : ''}`}>
                <Checkbox label={f.label} checked={!!values[f.name]} onChange={(e) => set(f.name, e.target.checked)} />
              </div>
            );
          } else control = <Input {...common} />;
          return (
            <FormField key={f.name} label={f.label} required={f.required} hint={f.hint} error={touched ? errors[f.name] : null} className={f.full || f.type === 'textarea' ? 'sm:col-span-2' : ''}>
              {control}
            </FormField>
          );
        })}
      </form>
    </Modal>
  );
}
