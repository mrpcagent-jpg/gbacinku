export interface Photo {
  uri: string;
  filename: string;
}

export const uploadPhoto = async (photo: Photo): Promise<string> => {
  // Photos are stored locally through AsyncStorage
  // In production, implement multipart form upload to backend
  return photo.uri;
};
