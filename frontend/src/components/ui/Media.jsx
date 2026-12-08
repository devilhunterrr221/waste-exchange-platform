import { categoryIcon } from './FoodMarks.jsx';
import { cx } from '../../lib/cx.js';
import { initials } from '../../lib/format.js';
import { unsplash, unsplashSrcSet } from '../../lib/images.js';

/** Food batch photo with a fixed aspect ratio. Falls back to the category icon. */
export function Thumb({ src, category, alt = '', ratio = 'square', width = 56, className }) {
  const height = ratio === 'square' ? width : Math.round((width * 3) / 4);
  const Icon = categoryIcon(category);
  return (
    <span
      className={cx(
        'relative block shrink-0 overflow-hidden rounded-md bg-stone',
        ratio === 'square' ? 'aspect-square' : 'aspect-[4/3]',
        className,
      )}
      style={{ width }}
    >
      {src ? (
        <img
          src={unsplash(src, width, height)}
          srcSet={unsplashSrcSet(src, width, height)}
          alt={alt}
          loading="lazy"
          className="absolute inset-0 size-full object-cover"
        />
      ) : (
        <Icon size={Math.round(width / 2.6)} className="absolute inset-0 m-auto text-moss-2" aria-hidden />
      )}
    </span>
  );
}

/** Organisation avatar: the venue photo for food providers, initials for NGOs and people. */
export function Avatar({ src, name, size = 32, className }) {
  if (src) {
    return (
      <img
        src={unsplash(src, size, size)}
        srcSet={unsplashSrcSet(src, size, size)}
        alt=""
        loading="lazy"
        className={cx('aspect-square shrink-0 rounded-md object-cover', className)}
        style={{ width: size }}
      />
    );
  }
  return (
    <span
      className={cx('grid aspect-square shrink-0 place-items-center rounded-md bg-moss-soft font-semibold text-moss', className)}
      style={{ width: size, fontSize: Math.max(10, size * 0.36) }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}
