import {useTranslations} from "next-intl";

const BLOCK_CLASS = "bg-surface-container-high";

// Where the form will be while its definition loads: a choice, the message box,
// a line of text and the button, in their real sizes.
export default function ContactFormSkeleton() {
  const t = useTranslations("LoadingComponent");
  return (
    <div role="status" className="flex flex-col gap-5 motion-safe:animate-pulse">
      <span className="sr-only">{t("loading")}</span>
      <div className="flex flex-col gap-2">
        <div className={`${BLOCK_CLASS} h-6 w-20 rounded-lg`}/>
        <div className="flex flex-wrap gap-2">
          <div className={`${BLOCK_CLASS} h-10 w-24 rounded-lg`}/>
          <div className={`${BLOCK_CLASS} h-10 w-24 rounded-lg`}/>
          <div className={`${BLOCK_CLASS} h-10 w-28 rounded-lg`}/>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <div className={`${BLOCK_CLASS} h-6 w-20 rounded-lg`}/>
        <div className={`${BLOCK_CLASS} h-50 rounded-2xl`}/>
      </div>
      <div className="flex flex-col gap-1.5">
        <div className={`${BLOCK_CLASS} h-6 w-32 rounded-lg`}/>
        <div className={`${BLOCK_CLASS} h-14 rounded-2xl`}/>
      </div>
      <div className={`${BLOCK_CLASS} h-10 w-24 rounded-full`}/>
    </div>
  );
}
