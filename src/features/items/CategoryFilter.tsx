import { useState } from 'react';
import type { Category } from '@/shared/types/item';
import { Chip } from '@/shared/ui/Chip';
import type { CategoryFilterValue } from './categoryFilterValue';
import { CATEGORY_OPTIONS, SUBCATEGORY_OPTIONS } from './itemLabels';

/** 카테고리 칩 줄 + 고르면 스르륵 내려오는 세부 종류 칩 줄. 옷장·룩북 수정이 같이 쓴다 */
export function CategoryFilter({
  value,
  onChange,
}: {
  value: CategoryFilterValue;
  onChange: (value: CategoryFilterValue) => void;
}) {
  // "전체"로 접힐 때도 접히는 동안 직전 세부 칩이 보이도록 마지막 카테고리를 기억한다
  const [lastCategory, setLastCategory] = useState<Category | undefined>(
    value.category === 'all' ? undefined : value.category,
  );
  const isSubcategoryOpen = value.category !== 'all';

  const selectCategory = (category: Category | 'all') => {
    onChange({ category, subcategory: 'all' });
    if (category !== 'all') setLastCategory(category);
  };

  return (
    // 세부 줄이 접혀 있을 때 빈 간격이 생기지 않게 한 묶음으로 둔다
    <div>
      <div className="-mx-4 flex scrollbar-none gap-2 overflow-x-auto px-4 pb-1">
        <Chip isSelected={value.category === 'all'} onClick={() => selectCategory('all')}>
          전체
        </Chip>
        {CATEGORY_OPTIONS.map((option) => (
          <Chip
            key={option.value}
            isSelected={value.category === option.value}
            onClick={() => selectCategory(option.value)}
          >
            {option.label}
          </Chip>
        ))}
      </div>

      <div
        className="collapsible -mx-4"
        data-open={isSubcategoryOpen}
        aria-hidden={!isSubcategoryOpen}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="flex scrollbar-none gap-1.5 overflow-x-auto px-4 pt-1.5 pb-1">
            {lastCategory && (
              <>
                <Chip
                  size="sm"
                  isSelected={value.subcategory === 'all'}
                  onClick={() => onChange({ category: lastCategory, subcategory: 'all' })}
                >
                  전체
                </Chip>
                {SUBCATEGORY_OPTIONS[lastCategory].map((option) => (
                  <Chip
                    key={option.value}
                    size="sm"
                    isSelected={value.subcategory === option.value}
                    onClick={() => onChange({ category: lastCategory, subcategory: option.value })}
                  >
                    {option.label}
                  </Chip>
                ))}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
