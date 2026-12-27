import type { CSSProperties, ReactNode } from 'react';
import apple from '../../../assets/vdt/apple.webp';
import basket from '../../../assets/vdt/basket.webp';
import chips from '../../../assets/vdt/chips.webp';
import lettuce from '../../../assets/vdt/lettuce.webp';
import milk from '../../../assets/vdt/milk.webp';
import orangeJuice from '../../../assets/vdt/orange-juice.webp';
import vdtBoard from '../../../assets/vdt/vdt-board.webp';
import { cx } from '../../../lib/cx';
import page from '../CampaignDetailPage.module.css';

/*
 * Van den Tweel Supermarket's props, shared by its two campaigns (Week Knallers and Summer
 * Pick'n Win): the basket of groceries round the phone, the store with the supermarket's own
 * advertising hanging in it, and a barcode scanner. Their styles are in the page's stylesheet.
 */

/** The big products behind the phone: a bag of chips and a bottle of juice. */
const BIG = [
  { src: chips, width: 300, height: 472, className: page.bigChips },
  { src: orangeJuice, width: 240, height: 743, className: page.bigJuice },
] as const;

/** The products in the basket, in the order they drop into it. */
const IN_BASKET = [
  { src: lettuce, width: 440, height: 362, className: page.inLettuce },
  { src: chips, width: 300, height: 472, className: page.inChips },
  { src: milk, width: 300, height: 734, className: page.inMilk },
  { src: orangeJuice, width: 240, height: 743, className: page.inJuice },
  { src: apple, width: 300, height: 317, className: page.inApple },
] as const;

/**
 * The banner's product shot for the supermarket: the big products behind the phone, the basket
 * with its products in it in front on the left, and `children` (the campaign's own card) in
 * front on the right.
 */
export function Groceries({ children }: { children?: ReactNode }) {
  return (
    <>
      {BIG.map((item, index) => (
        <img
          key={item.className}
          className={cx(page.item, item.className)}
          style={{ '--i': index } as CSSProperties}
          src={item.src}
          alt=""
          width={item.width}
          height={item.height}
          decoding="async"
        />
      ))}
      <div className={page.basketGroup}>
        {/* The basket twice: whole behind its products, and its front wall and rim (clipped)
            in front of them, so they stand in it. */}
        <img className={page.basket} src={basket} alt="" width={820} height={364} decoding="async" />
        {IN_BASKET.map((item, index) => (
          <img
            key={item.className}
            className={cx(page.inBasket, item.className)}
            style={{ '--i': index } as CSSProperties}
            src={item.src}
            alt=""
            width={item.width}
            height={item.height}
            decoding="async"
          />
        ))}
        <img className={cx(page.basket, page.basketFront)} src={basket} alt="" width={820} height={364} decoding="async" />
      </div>
      {children}
    </>
  );
}

/** A photo of the store (1672 x 941), filling the Opportunity scene. */
export function StorePhoto({ src }: { src: string }) {
  return <img className={page.oppPhoto} src={src} alt="" width={1672} height={941} loading="lazy" decoding="async" />;
}

/** Van den Tweel's own advertising, for the sign that hangs in the store. */
export function StoreSign() {
  return <img src={vdtBoard} alt="" width={523} height={227} loading="lazy" decoding="async" />;
}

/** A barcode scanner with its beam, for 04's number. */
export function ScannerIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 36" aria-hidden="true" focusable="false">
      <path d="M3 6h24a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3h-9.5l-4.2 15.2A2.5 2.5 0 0 1 10.9 34H7.6a1.6 1.6 0 0 1-1.5-2.1L10 17H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z" />
      <path className={page.scannerBeam} d="M34 8.5a6 6 0 0 1 0 6M38.5 5a11 11 0 0 1 0 13M43 1.5a16 16 0 0 1 0 20" />
    </svg>
  );
}
