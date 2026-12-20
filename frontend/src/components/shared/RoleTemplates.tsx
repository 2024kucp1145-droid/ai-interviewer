import { ArrowRight, Layers } from 'lucide-react';
import MagicBento from '@/components/reactbits/MagicBento';
import { getDefaultsForRole, ROLE_CATEGORIES } from '@/data/roleCatalog';

export type Template = { title: string; category: string };
export const templates = ROLE_CATEGORIES.flatMap(({ category, roles }) =>
  roles.map((title) => ({ title, category })),
);

export function RoleTemplates({
  items,
  onChoose,
  columns = 2,
  action = 'Use template',
}: {
  items: Template[];
  onChoose: (item: Template) => void;
  columns?: number;
  action?: string;
}) {
  if (!items.length)
    return (
      <p className="r1-card p-5" role="status">
        No matching roles. Try another industry or search term.
      </p>
    );
  return (
    <MagicBento
      columns={columns}
      minCellWidth={285}
      autoHeight
      rowHeight={175}
      gap={16}
      radius={16}
      interactive
      enableTilt
      enableBorderGlow
      intro={false}
      textAutoHide={false}
      items={items.map((item) => {
        const { category, title } = item;
        const skills = getDefaultsForRole(title, category).skills;
        return {
          id: category + '-' + title,
          content: (
            <article className="fh-template">
              <span>
                <Layers size={16} />
                {category}
              </span>
              <h3>{title}</h3>
              <p>{skills}</p>
              <button
                type="button"
                aria-label={action + ' for ' + title}
                onClick={() => onChoose(item)}
              >
                {action} <ArrowRight size={16} />
              </button>
            </article>
          ),
        };
      })}
    />
  );
}
