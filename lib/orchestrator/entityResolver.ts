import type { EmployeeTrip } from "@/lib/types";

export interface ResolvedEntities {
  airline: string;
  fareClass: string;
  physicalCabinCandidate: string;
  hotelGroup: string;
  hotelBrand: string;
  city: string;
  employeeLevel: string;
  travelDate: string;
}

export function resolveEntities(trip: EmployeeTrip): ResolvedEntities {
  const hotelBrand = trip.hotelName.includes("万枫")
    ? "万豪万枫"
    : trip.hotelName.includes("希尔顿花园")
      ? "希尔顿花园"
      : trip.hotelName;
  const physicalCabinCandidate = ["Y", "B", "M", "H", "K", "L"].includes(trip.fareClass)
    ? "economy"
    : "unknown";

  return {
    airline: trip.airline,
    fareClass: trip.fareClass,
    physicalCabinCandidate,
    hotelGroup: trip.hotelGroup,
    hotelBrand,
    city: trip.toCity,
    employeeLevel: trip.employeeLevel,
    travelDate: trip.travelDate
  };
}
