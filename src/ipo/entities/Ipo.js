const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');

const Ipo = sequelize.define('Ipo', {
  ipoRefId: { type: DataTypes.STRING(80), primaryKey: true, field: 'ipo_ref_id' },
  slug: { type: DataTypes.STRING(120), allowNull: false, unique: true },
  niftytraderSlug: { type: DataTypes.STRING(120), field: 'niftytrader_slug' },
  symbol: { type: DataTypes.STRING(20) },
  isin: { type: DataTypes.STRING(20), unique: true },
  name: { type: DataTypes.STRING(200), allowNull: false },
  brandName: { type: DataTypes.STRING(200), field: 'brand_name' },
  shortName: { type: DataTypes.STRING(100), field: 'short_name' },
  issueType: { type: DataTypes.STRING(20), field: 'issue_type' },
  industry: { type: DataTypes.STRING(100) },
  listingExchange: { type: DataTypes.STRING(15), field: 'listing_exchange' },
  nseEnabled: { type: DataTypes.BOOLEAN, field: 'nse_enabled' },
  bseEnabled: { type: DataTypes.BOOLEAN, field: 'bse_enabled' },
  faceValue: { type: DataTypes.DECIMAL(10, 2), field: 'face_value' },
  issueSizeCr: { type: DataTypes.DECIMAL(14, 2), field: 'issue_size_cr' },
  lotSize: { type: DataTypes.INTEGER, field: 'lot_size' },
  minimumQuantity: { type: DataTypes.INTEGER, field: 'minimum_quantity' },
  minPrice: { type: DataTypes.DECIMAL(10, 2), field: 'min_price' },
  maxPrice: { type: DataTypes.DECIMAL(10, 2), field: 'max_price' },
  cutOffPrice: { type: DataTypes.DECIMAL(10, 2), field: 'cut_off_price' },
  freshIssueCr: { type: DataTypes.DECIMAL(14, 2), field: 'fresh_issue_cr' },
  ofsIssueCr: { type: DataTypes.DECIMAL(14, 2), field: 'ofs_issue_cr' },
  biddingStartDate: { type: DataTypes.DATEONLY, field: 'bidding_start_date' },
  biddingEndDate: { type: DataTypes.DATEONLY, field: 'bidding_end_date' },
  allotmentDate: { type: DataTypes.DATEONLY, field: 'allotment_date' },
  listingDate: { type: DataTypes.DATEONLY, field: 'listing_date' },
  registrarName: { type: DataTypes.STRING(100), field: 'registrar_name' },
  registrarWebsite: { type: DataTypes.STRING(200), field: 'registrar_website' },
  leadManagerName: { type: DataTypes.STRING(200), field: 'lead_manager_name' },
  about: { type: DataTypes.TEXT },
  logoUrl: { type: DataTypes.STRING(500), field: 'logo_url' },
  createdAt: { type: DataTypes.DATE, field: 'created_at' },
}, {
  tableName: 'ipo',
  timestamps: false,
});

module.exports = Ipo;
