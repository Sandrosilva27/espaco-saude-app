import React from "react";

/**
 * Biblioteca oficial de ícones Google Cloud (Core Products + Categories)
 * Arquivos SVG locais em `/public/icons/google-cloud/`.
 */
export const GOOGLE_CLOUD_ICONS = {
  // Categories
  agents: "/icons/google-cloud/categories/Category Icons/Agents/SVG/Agents-512-color.svg",
  "ai-ml":
    "/icons/google-cloud/categories/Category Icons/AI _ Machine Learning/SVG/AIMachineLearning-512-color.svg",
  "business-intelligence":
    "/icons/google-cloud/categories/Category Icons/Business Intelligence/SVG/BusinessIntelligence-512-color.svg",
  collaboration:
    "/icons/google-cloud/categories/Category Icons/Collaboration/SVG/Collaboration-512-color.svg",
  compute: "/icons/google-cloud/categories/Category Icons/Compute/SVG/Compute-512-color.svg",
  containers:
    "/icons/google-cloud/categories/Category Icons/Containers/SVG/Containers-512-color.svg",
  "data-analytics":
    "/icons/google-cloud/categories/Category Icons/Data Analytics/SVG/DataAnalytics-512-color.svg",
  databases:
    "/icons/google-cloud/categories/Category Icons/Databases/SVG/Databases-512-color.svg",
  "developer-tools":
    "/icons/google-cloud/categories/Category Icons/Developer Tools/SVG/Developer_Tools-512-color.svg",
  devops: "/icons/google-cloud/categories/Category Icons/DevOps/SVG/DevOps-512-color.svg",
  "hybrid-multicloud":
    "/icons/google-cloud/categories/Category Icons/Hybrid & Multicloud/SVG/HybridMulticloud-512-color.svg",
  "integration-services":
    "/icons/google-cloud/categories/Category Icons/Integration Services/SVG/IntegrationServices-512-color.svg",
  "management-tools":
    "/icons/google-cloud/categories/Category Icons/Management Tools/SVG/ManagementTools-512-color.svg",
  "maps-geospatial":
    "/icons/google-cloud/categories/Category Icons/Maps & Geospatial/SVG/MapsGeospatial-512-color.svg",
  marketplace:
    "/icons/google-cloud/categories/Category Icons/Marketplace/SVG/Marketplace-512-color.svg",
  "media-services":
    "/icons/google-cloud/categories/Category Icons/Media Services/SVG/MediaServices-512-color.svg",
  migration:
    "/icons/google-cloud/categories/Category Icons/Migration/SVG/Migration-512-color.svg",
  networking:
    "/icons/google-cloud/categories/Category Icons/Networking/SVG/Networking-512-color-rgb.svg",
  observability:
    "/icons/google-cloud/categories/Category Icons/Observability/SVG/Observability-512-color.svg",
  operations:
    "/icons/google-cloud/categories/Category Icons/Operations/SVG/Operations-512-color.svg",
  "security-identity":
    "/icons/google-cloud/categories/Category Icons/Security Identity/SVG/SecurityIdentity-512-color.svg",
  "serverless-computing":
    "/icons/google-cloud/categories/Category Icons/Serverless Computing/SVG/ServerlessComputing-512-color.svg",
  storage: "/icons/google-cloud/categories/Category Icons/Storage/SVG/Storage-512-color.svg",
  "web-mobile":
    "/icons/google-cloud/categories/Category Icons/Web & Mobile/SVG/WebMobile-512-color.svg",

  // Core Products
  alloydb:
    "/icons/google-cloud/core-products/Unique Icons/AlloyDB/SVG/AlloyDB-512-color.svg",
  bigquery:
    "/icons/google-cloud/core-products/Unique Icons/BigQuery/SVG/BigQuery-512-color.svg",
  "cloud-run":
    "/icons/google-cloud/core-products/Unique Icons/Cloud Run/SVG/CloudRun-512-color-rgb.svg",
  "cloud-spanner":
    "/icons/google-cloud/core-products/Unique Icons/Cloud Spanner/SVG/CloudSpanner-512-color.svg",
  "cloud-sql":
    "/icons/google-cloud/core-products/Unique Icons/Cloud SQL/SVG/CloudSQL-512-color.svg",
  "cloud-storage":
    "/icons/google-cloud/core-products/Unique Icons/Cloud Storage/SVG/Cloud_Storage-512-color.svg",
  "compute-engine":
    "/icons/google-cloud/core-products/Unique Icons/Compute Engine/SVG/ComputeEngine-512-color-rgb.svg",
  gke: "/icons/google-cloud/core-products/Unique Icons/GKE/SVG/GKE-512-color.svg",
  looker: "/icons/google-cloud/core-products/Unique Icons/Looker/SVG/Looker-512-color.svg",
  "security-command-center":
    "/icons/google-cloud/core-products/Unique Icons/Security Command Center/SVG/SecurityCommandCenter-512-color.svg",
  "vertex-ai":
    "/icons/google-cloud/core-products/Unique Icons/Vertex AI/SVG/VertexAI-512-color.svg",
} as const;

export type GoogleCloudIconName = keyof typeof GOOGLE_CLOUD_ICONS;

interface GoogleCloudIconProps {
  name: GoogleCloudIconName;
  alt?: string;
  size?: number;
  className?: string;
}

export function GoogleCloudIcon({
  name,
  alt,
  size = 24,
  className = "",
}: GoogleCloudIconProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={GOOGLE_CLOUD_ICONS[name]}
      alt={alt ?? name}
      width={size}
      height={size}
      loading="lazy"
      className={`inline-block shrink-0 object-contain ${className}`}
    />
  );
}
