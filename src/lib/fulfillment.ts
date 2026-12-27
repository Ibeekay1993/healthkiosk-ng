export type RoutingMode = 'doctor_selected' | 'patient_selected' | 'nearby_only' | 'any_available';
export type FulfillmentMode = 'delivery' | 'pickup' | 'either';

export const routingModeOptions: Array<{ value: RoutingMode; label: string; description: string }> = [
  { value: 'doctor_selected', label: 'Doctor selected', description: 'The clinician picks the exact partner to receive it.' },
  { value: 'patient_selected', label: 'Patient selected', description: 'The patient chooses from the shortlist.' },
  { value: 'nearby_only', label: 'Nearby only', description: 'Only nearby partners are shown first.' },
  { value: 'any_available', label: 'Any available', description: 'Show all available partners with ranking.' },
];

export const fulfillmentModeOptions: Array<{ value: FulfillmentMode; label: string; description: string }> = [
  { value: 'delivery', label: 'Delivery', description: 'Send it with a rider to the patient.' },
  { value: 'pickup', label: 'Pickup', description: 'The patient collects it in person.' },
  { value: 'either', label: 'Either', description: 'Let the patient decide during checkout.' },
];

export const isDoctorSelectedRoute = (routingMode?: string | null) => routingMode === 'doctor_selected';
