import { cx } from "./cx";
export const Skeleton = ({ className }: { className?: string }) => <span aria-hidden="true" className={cx("block rounded-mark bg-sunken", className)} />;
