'use client';

import {CircleAlert, CloudOff, Info} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";
import {useCallback, useEffect, useRef, useState} from "react";
import {contactApiRepository} from "@/domain/contact_api_repository";
import type {ContactFormDefinition} from "@/domain/contact_form_definition";
import {Notice, NoticeTone} from "@/presentation/app_components/notice";
import ContactFormFields from "@/presentation/contact/contact_form_fields";
import ContactFormSkeleton from "@/presentation/contact/contact_form_skeleton";

type ContactFormView =
  | {kind: "loading"}
  | {kind: "ready"; form: ContactFormDefinition}
  | {kind: "offline"}
  | {kind: "failed"};

// Loads the form's definition from the backend, then draws the form from it.
export default function ContactForm() {
  const t = useTranslations("Contact");
  const tGeneral = useTranslations("General");
  const locale = useLocale();
  const [view, setView] = useState<ContactFormView>({kind: "loading"});
  // Ignores the answer to a load that a later one, or leaving the page, replaced.
  const loadId = useRef(0);
  const dropLoad = useCallback(() => {
    loadId.current++;
  }, []);

  const loadAsync = useCallback(async () => {
    const id = ++loadId.current;
    if (!navigator.onLine) {
      setView({kind: "offline"});
      return;
    }
    setView({kind: "loading"});
    let loaded: ContactFormView;
    try {
      loaded = {kind: "ready", form: await contactApiRepository.loadFormAsync(locale)};
    } catch (error) {
      console.warn("The contact form could not be loaded.", error);
      loaded = {kind: navigator.onLine ? "failed" : "offline"};
    }
    if (id === loadId.current) {
      setView(loaded);
    }
  }, [locale]);

  useEffect(() => {
    if (!contactApiRepository.isConfigured) {
      return;
    }
    void loadAsync();
    return dropLoad;
  }, [loadAsync, dropLoad]);

  // Back online, the form loads by itself.
  const isOffline = view.kind === "offline";
  useEffect(() => {
    if (!isOffline) {
      return;
    }
    function onOnline() {
      void loadAsync();
    }
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [isOffline, loadAsync]);

  if (!contactApiRepository.isConfigured) {
    return <Notice tone={NoticeTone.Neutral} icon={Info} title={t("unconfigured")}/>;
  }
  switch (view.kind) {
    case "loading":
      return <ContactFormSkeleton/>;
    case "ready":
      return <ContactFormFields form={view.form}/>;
    case "offline":
      return <Notice tone={NoticeTone.Neutral} icon={CloudOff} title={tGeneral("offline")} caption={t("offlineBody")}/>;
    case "failed":
      return (
        <Notice
          tone={NoticeTone.Error}
          icon={CircleAlert}
          title={t("loadFailed")}
          action={{label: tGeneral("retry"), onAction: () => void loadAsync()}}
          isAlert
        />
      );
  }
}
