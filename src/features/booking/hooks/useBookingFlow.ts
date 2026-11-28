import { useMemo, useState } from "react";
import { validatePublicRegistration } from "../../../utils/validation";

export type BookingFlowState = {
  fullName: string;
  phone: string;
  isFormValid: boolean;
  submitted: boolean;
};

export function useBookingFlow() {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const errors = useMemo(
    () => validatePublicRegistration(fullName, phone),
    [fullName, phone],
  );

  const isFormValid = useMemo(
    () => !errors.fullName && !errors.phone,
    [errors.fullName, errors.phone],
  );

  const state: BookingFlowState = {
    fullName,
    phone,
    isFormValid,
    submitted,
  };

  return {
    state,
    errors,
    setFullName,
    setPhone,
    setSubmitted,
  };
}
