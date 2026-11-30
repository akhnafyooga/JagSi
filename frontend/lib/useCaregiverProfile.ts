'use client';

import { auth, profileText, useProfileData } from './profileStore';

export function useCaregiverProfile() {
  const { data } = useProfileData();
  return {
    caregiverName: profileText(data, 'caregiver_name') || profileText(data, 'full_name') || null,
    wearerName: profileText(data, 'wearer_name') || null,
    relationship: profileText(data, 'wearer_relationship') || null,
    emergencyName: profileText(data, 'emergency_name') || null,
    emergencyPhone: profileText(data, 'emergency_phone') || null,
    configured: Boolean(auth),
  };
}
