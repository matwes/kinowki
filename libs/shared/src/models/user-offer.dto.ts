export interface UserOfferDto {
  activeUser: string;
  offers: {
    trade: Record<string, number>;
    want: Record<string, number>;
  };
}
