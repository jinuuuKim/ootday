import { useState, type FormEvent, type ReactNode } from 'react';
import { COLOR_PALETTE } from '@/shared/lib/color';
import type { Anchor, Category, Measurements } from '@/shared/types/item';
import { Button } from '@/shared/ui/Button';
import { Chip } from '@/shared/ui/Chip';
import { FormField } from '@/shared/ui/FormField';
import { INPUT_CLASS } from '@/shared/ui/styles';
import {
  fieldsFromFormState,
  formStateFromFields,
  type ItemFormErrors,
  type ItemFormState,
} from './itemFormState';
import {
  CATEGORY_OPTIONS,
  FIT_OPTIONS,
  MEASUREMENT_LABELS,
  MEASUREMENTS_BY_CATEGORY,
  STATUS_OPTIONS,
  STORAGE_OPTIONS,
  SUBCATEGORY_OPTIONS,
  subcategoryLabel,
  WARMTH_OPTIONS,
} from './itemLabels';
import type { ItemFields } from './itemService';

type ItemFormProps = {
  initialFields: ItemFields;
  submitLabel: string;
  onSubmit: (fields: ItemFields) => Promise<void>;
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="glass space-y-4 rounded-3xl p-5">
      <h2 className="text-base font-bold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function ColorSwatches({
  value,
  onChange,
  allowNone,
}: {
  value: string;
  onChange: (id: string) => void;
  allowNone?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {allowNone && (
        <Chip isSelected={value === ''} onClick={() => onChange('')}>
          없음
        </Chip>
      )}
      {COLOR_PALETTE.map((color) => (
        <button
          key={color.id}
          type="button"
          title={color.label}
          aria-label={color.label}
          aria-pressed={value === color.id}
          onClick={() => onChange(color.id)}
          className={`h-9 w-9 rounded-full border-2 transition ${
            value === color.id ? 'border-accent scale-110' : 'border-line'
          }`}
          style={{ backgroundColor: color.hex }}
        />
      ))}
    </div>
  );
}

export function ItemForm({ initialFields, submitLabel, onSubmit }: ItemFormProps) {
  const [state, setState] = useState<ItemFormState>(() => formStateFromFields(initialFields));
  const [errors, setErrors] = useState<ItemFormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>();
  const [previous] = useState<{ category: Category; anchor: Anchor }>(() => ({
    category: initialFields.category,
    anchor: initialFields.anchor,
  }));

  const update = <K extends keyof ItemFormState>(key: K, value: ItemFormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
  };
  const updateCategory = (category: Category) => {
    // 세부 종류는 카테고리마다 다르므로 카테고리가 바뀌면 비운다
    setState((current) =>
      current.category === category ? current : { ...current, category, subcategory: '' },
    );
  };
  const updateMeasurement = (key: keyof Measurements, value: string) => {
    setState((current) => ({
      ...current,
      measurements: { ...current.measurements, [key]: value },
    }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const result = fieldsFromFormState(state, previous);
    if (result.errors) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setSubmitError(undefined);
    setIsSubmitting(true);
    try {
      await onSubmit(result.fields);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : String(error));
      setIsSubmitting(false);
    }
  };

  const colorLabel = COLOR_PALETTE.find((color) => color.id === state.colorPrimary)?.label;
  const measurementKeys = MEASUREMENTS_BY_CATEGORY[state.category];

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
      <Section title="기본 정보">
        <FormField label="이름" htmlFor="name" isRequired error={errors.name}>
          <input
            id="name"
            className={INPUT_CLASS}
            value={state.name}
            onChange={(event) => update('name', event.target.value)}
            placeholder="예: 네이비 옥스포드 셔츠"
            autoComplete="off"
          />
        </FormField>
        <FormField label="카테고리" isRequired hint="마네킹에 입히는 순서를 정합니다.">
          <div className="flex flex-wrap gap-2">
            {CATEGORY_OPTIONS.map((option) => (
              <Chip
                key={option.value}
                isSelected={state.category === option.value}
                onClick={() => updateCategory(option.value)}
              >
                {option.label}
              </Chip>
            ))}
          </div>
        </FormField>
        <FormField label="세부 종류">
          <div className="flex flex-wrap gap-2">
            {SUBCATEGORY_OPTIONS[state.category].map((option) => (
              <Chip
                key={option.value}
                size="sm"
                isSelected={state.subcategory === option.value}
                onClick={() =>
                  update('subcategory', state.subcategory === option.value ? '' : option.value)
                }
              >
                {option.label}
              </Chip>
            ))}
            {/* 예전에 직접 입력한 값이 목록에 없으면 그대로 보여준다 (누르면 해제) */}
            {state.subcategory &&
              !SUBCATEGORY_OPTIONS[state.category].some(
                (option) => option.value === state.subcategory,
              ) && (
                <Chip size="sm" isSelected onClick={() => update('subcategory', '')}>
                  {subcategoryLabel(state.category, state.subcategory)}
                </Chip>
              )}
          </div>
        </FormField>
        <FormField label="브랜드" htmlFor="brand">
          <input
            id="brand"
            className={INPUT_CLASS}
            value={state.brand}
            onChange={(event) => update('brand', event.target.value)}
          />
        </FormField>
      </Section>

      <Section title="색 · 핏 · 두께">
        <FormField label={`주 색상${colorLabel ? ` · ${colorLabel}` : ''}`} isRequired>
          <ColorSwatches value={state.colorPrimary} onChange={(id) => update('colorPrimary', id)} />
        </FormField>
        <FormField label="보조 색상">
          <ColorSwatches
            allowNone
            value={state.colorSecondary}
            onChange={(id) => update('colorSecondary', id)}
          />
        </FormField>
        <FormField label="핏">
          <div className="flex flex-wrap gap-2">
            <Chip isSelected={state.fitTag === ''} onClick={() => update('fitTag', '')}>
              모름
            </Chip>
            {FIT_OPTIONS.map((option) => (
              <Chip
                key={option.value}
                isSelected={state.fitTag === option.value}
                onClick={() => update('fitTag', option.value)}
              >
                {option.label}
              </Chip>
            ))}
          </div>
        </FormField>
        <FormField label="보온도" isRequired hint="날씨 맞춤 추천에 씁니다.">
          <div className="grid grid-cols-5 gap-1.5">
            {WARMTH_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => update('warmth', option.value)}
                aria-pressed={state.warmth === option.value}
                className={`flex h-16 flex-col items-center justify-center rounded-2xl border text-xs transition duration-200 ${
                  state.warmth === option.value
                    ? 'border-accent bg-accent-soft text-ink shadow-soft'
                    : 'border-line bg-surface/70 text-ink-muted'
                }`}
              >
                <span className="text-base font-semibold">{option.value}</span>
                {option.label}
              </button>
            ))}
          </div>
        </FormField>
      </Section>

      {measurementKeys.length > 0 && (
        <Section title="실측 (cm)">
          <div className="grid grid-cols-2 gap-3">
            {measurementKeys.map((key) => (
              <FormField
                key={key}
                label={MEASUREMENT_LABELS[key]}
                htmlFor={`m-${key}`}
                error={errors[`measurements.${key}`]}
              >
                <input
                  id={`m-${key}`}
                  className={INPUT_CLASS}
                  inputMode="decimal"
                  value={state.measurements[key]}
                  onChange={(event) => updateMeasurement(key, event.target.value)}
                />
              </FormField>
            ))}
          </div>
        </Section>
      )}

      <Section title="구매 정보">
        <div className="grid grid-cols-2 gap-3">
          <FormField label="가격 (원)" htmlFor="price" error={errors.price}>
            <input
              id="price"
              className={INPUT_CLASS}
              inputMode="numeric"
              value={state.price}
              onChange={(event) => update('price', event.target.value)}
            />
          </FormField>
          <FormField label="구매일" htmlFor="purchaseDate">
            <input
              id="purchaseDate"
              type="date"
              className={INPUT_CLASS}
              value={state.purchaseDate}
              onChange={(event) => update('purchaseDate', event.target.value)}
            />
          </FormField>
        </div>
        <FormField label="구매처" htmlFor="purchaseFrom">
          <input
            id="purchaseFrom"
            className={INPUT_CLASS}
            value={state.purchaseFrom}
            onChange={(event) => update('purchaseFrom', event.target.value)}
            placeholder="무신사, 중고, 보세…"
          />
        </FormField>
        <FormField
          label="상품 링크"
          htmlFor="sourceUrl"
          error={errors.sourceUrl}
          hint="기록용으로만 저장합니다. 앱이 이 주소에 접속하지 않습니다."
        >
          <input
            id="sourceUrl"
            type="url"
            inputMode="url"
            className={INPUT_CLASS}
            value={state.sourceUrl}
            onChange={(event) => update('sourceUrl', event.target.value)}
          />
        </FormField>
      </Section>

      <Section title="상태">
        <FormField label="보유 상태" isRequired>
          <div className="flex flex-wrap gap-2">
            {STATUS_OPTIONS.map((option) => (
              <Chip
                key={option.value}
                isSelected={state.status === option.value}
                onClick={() => update('status', option.value)}
              >
                {option.label}
              </Chip>
            ))}
          </div>
        </FormField>
        <FormField label="보관 위치" isRequired>
          <div className="flex flex-wrap gap-2">
            {STORAGE_OPTIONS.map((option) => (
              <Chip
                key={option.value}
                isSelected={state.storage === option.value}
                onClick={() => update('storage', option.value)}
              >
                {option.label}
              </Chip>
            ))}
          </div>
        </FormField>
      </Section>

      {Object.keys(errors).length > 0 && (
        <p className="text-sm text-danger">입력값을 확인하세요.</p>
      )}
      {submitError && (
        <p className="rounded-xl bg-danger/10 p-3 text-sm text-danger">{submitError}</p>
      )}
      <Button type="submit" variant="primary" isFullWidth disabled={isSubmitting}>
        {isSubmitting ? '저장 중…' : submitLabel}
      </Button>
    </form>
  );
}
