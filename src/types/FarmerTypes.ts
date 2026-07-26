export type FarmType = 'crop' | 'livestock' | 'mixed';

export type Coordinates = {
  latitude: number;
  longitude: number;
  accuracy?: number;
};

export type Field = {
  id: string;
  size: number;
  sizeUnit: 'acres' | 'hectares';
  coordinates: Coordinates;
  crops: string[];
  soilType?: string;
  irrigation?: boolean;
};

export interface FarmerProfile {
  id?: string;
  agentId?: string;
  status?: string;
  biodata: {
    name: string;
    age: number;
    gender: 'male' | 'female' | 'other';
    phone: string;
    email?: string;
    address: string;
    state: string;
    lga: string;
    town: string;
    maritalStatus?: 'single' | 'married' | 'widowed' | 'divorced';
    nextOfKin?: string;
    nextOfKinPhone?: string;
  };
  farm: {
    type: FarmType;
    size: number;
    sizeUnit: 'acres' | 'hectares';
    coordinates: Coordinates;
    crops?: string[];
    livestock?: string[];
  };
  photos: {
    farmer?: string;
    farm?: string[];
    idProof?: string;
  };
  meta: {
    createdAt: string;
    updatedAt: string;
    syncStatus: 'pending' | 'synced';
    lastSyncAt?: string;
    localId?: string;
  };
  fields: Field[];
}
