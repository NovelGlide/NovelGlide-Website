import Image from "next/image";

// A phone around an app screenshot: a thin dark bezel and a screen whose
// corners are 13% of its width, as a real phone's are. A band of the page
// colour above and below the screenshot (where a phone has its status bar and
// home indicator) keeps the corners over empty screen, so they never cut off
// the app's corner buttons. The bands use aspect-ratio, which follows the
// phone's own width: a percentage padding would follow the parent's width.
// The width comes from the caller.
const BAND_CLASS = "aspect-[100/9] w-full";

export default function PhoneFrame({
  src,
  alt,
  className = "",
  sizes,
  priority = false,
}: Readonly<{
  src: string,
  alt: string,
  className?: string,
  sizes: string,
  priority?: boolean,
}>) {
  return (
    <div
      className={`overflow-hidden rounded-[13%/5.55%] border-[3px] border-on-surface bg-surface shadow-[0_24px_60px_-20px_rgb(27_28_27/0.35)] sm:border-4 ${className}`}
    >
      <div className={BAND_CLASS}/>
      <Image
        className="block h-auto w-full"
        src={src}
        alt={alt}
        width={780}
        height={1688}
        sizes={sizes}
        priority={priority}
      />
      <div className={BAND_CLASS}/>
    </div>
  );
}
