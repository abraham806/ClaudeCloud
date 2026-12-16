"use client";

import { startTransition, type FormEvent } from "react";

/**
 * Envoie le formulaire sans le vider : React remet les champs à zéro après
 * une action de formulaire, ce qui ferait perdre la saisie en cas d'erreur.
 */
export function submitWithoutReset(formAction: (data: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => formAction(data));
  };
}
