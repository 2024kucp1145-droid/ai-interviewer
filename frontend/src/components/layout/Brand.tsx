import { FlexHireIcon } from './BrandMark';
export function Brand() {
  return (
    <span className="r1-brand">
      <FlexHireIcon />
      <span>
        Flex<span style={{ color: 'var(--accent)' }}>Hire</span>
      </span>
    </span>
  );
}
