import type { ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import type { Element } from 'hast';
import remarkGfm from 'remark-gfm';

import Image from 'next/image';

import PhoneFrame from '@/presentation/app_components/phone_frame';

// The title that marks a blog image as a landscape tablet screenshot
// (1200 × 838), e.g. a two-page spread: `![alt](/blog/x.png "spread")`.
const SPREAD_TITLE = 'spread';

// A paragraph that holds nothing but an image is a blog screenshot. It is a
// <div>, not a <p>, as the phone frame is made of <div>s, which a <p> may not
// contain. On a phone it is a centred block of its own; from md up it floats
// right so the text runs beside it (written right after a heading, the
// section wraps it), and from lg up it reaches into the empty page margin.
// A tablet spread is too wide to float: it stays a centred block.
function Paragraph({
  node,
  children,
}: Readonly<{
  node?: Element,
  children?: ReactNode,
}>) {
  const image = node?.children.length === 1 ? node.children[0] : undefined;
  const isImageOnly = image?.type === 'element' && image.tagName === 'img';
  if (isImageOnly && image.properties.title === SPREAD_TITLE) {
    return <div className="clear-both my-6 flex justify-center">{children}</div>;
  }
  if (isImageOnly) {
    return (
      <div className="my-6 flex justify-center md:float-right md:clear-right md:my-2 md:ml-8 md:block lg:-mr-24 xl:-mr-40">
        {children}
      </div>
    );
  }
  return <p className="my-2 leading-7">{children}</p>;
}

// A landscape tablet around a screenshot: the phone frame's bezel and shadow,
// with corners that suit a wider screen.
function TabletFrame({
  src,
  alt,
}: Readonly<{
  src: string,
  alt: string,
}>) {
  return (
    <div className="w-full max-w-[640px] overflow-hidden rounded-[4%/5.7%] border-[3px] border-on-surface bg-surface p-[1.5%] shadow-[0_24px_60px_-20px_rgb(27_28_27/0.35)] sm:border-4">
      <Image
        className="block h-auto w-full"
        src={src}
        alt={alt}
        width={1200}
        height={838}
        sizes="(min-width: 768px) 640px, 92vw"
      />
    </div>
  );
}

// Blog images are app screenshots (780 × 1688, see `public/blog/`), shown in
// the same phone frame as the home page; one titled "spread" is a tablet's.
function Screenshot({
  src,
  alt,
  title,
}: Readonly<{
  src?: string | Blob,
  alt?: string,
  title?: string,
}>) {
  if (typeof src !== 'string') {
    return null;
  }
  if (title === SPREAD_TITLE) {
    return <TabletFrame src={src} alt={alt ?? ''}/>;
  }
  return (
    <PhoneFrame
      src={src}
      alt={alt ?? ''}
      className="w-[min(72vw,300px)] md:w-[220px] lg:w-[240px]"
      sizes="(min-width: 1024px) 240px, (min-width: 768px) 220px, 300px"
    />
  );
}

export default function MarkdownViewer({
  content,
}: Readonly<{
  content: string,
}>) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        h1: ({children}) => <h1 className="text-3xl font-bold mt-8 mb-4">{children}</h1>,
        h2: ({children}) => <h2 className="text-2xl font-bold my-4">{children}</h2>,
        h3: ({children}) => <h3 className="text-xl font-bold my-4">{children}</h3>,
        h4: ({children}) => <h4 className="text-lg font-bold my-4">{children}</h4>,
        h5: ({children}) => <h5 className="text-md font-bold my-4">{children}</h5>,
        h6: ({children}) => <h6 className="text-base font-bold my-4">{children}</h6>,
        p: Paragraph,
        img: Screenshot,
        ul: ({children}) => <ul className="list-disc list-inside my-2">{children}</ul>,
        ol: ({children}) => <ol className="list-decimal list-inside my-2">{children}</ol>,
        li: ({children}) => <li className="my-1 ml-4">{children}</li>,
        a: ({href, children}) => (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline hover:text-on-primary-container"
          >
            {children}
          </a>
        ),
      }}
    >
      {content}
    </ReactMarkdown>
  );
}
