import Database from "../lib/db";
import {z} from "zod";
import {RegionEnum} from "../data/RegionEnum";

const baseParamsSchema = z.object({
    truckId: z.string(),
    speedKmh: z.number().min(0),
    directionDegrees: z.number().min(0).max(360),
    predictionIntervalSeconds: z.number().min(1).max(3600).optional(), // 1 second to 1 hour
});

const coordsSchema = baseParamsSchema.extend({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
});

const regionSchema = baseParamsSchema.extend({
    location: z.enum(RegionEnum), // e.g., "Jakarta, Indonesia"
});
export const predictLocationParamsSchema = z.union([coordsSchema, regionSchema])

export type PredictLocationParams = z.infer<typeof predictLocationParamsSchema>
export type PredictLocationParamsWithCoords = Extract<PredictLocationParams, { latitude: number; longitude: number }>;
export type PredictLocationParamsWithRegion = Extract<PredictLocationParams, { location: RegionEnum }>;

export interface PredictionResult {
    truckId: string;
    predictedLatitude: number;
    predictedLongitude: number;
    currentRegion: string;
    snappedToRoad: boolean;
}

export interface TruckLocationPredictor {
    predictLocation(params: PredictLocationParams): Promise<PredictionResult | null>;

    generateInitialLocation(params: PredictLocationParamsWithRegion): Promise<PredictionResult>;

    calculatePrediction(params: PredictLocationParamsWithCoords): Promise<PredictionResult | null>;
}

export class MockTruckLocationPredictor implements TruckLocationPredictor {
    private generateRandomDirection(): number {
        return Math.random() * 360; // Random direction in degrees
    }

    private generateRandomSpeed(): number {
        return 20 + Math.random() * 80; // Random speed between 20 km/h and 100 km/h
    }

    async calculatePrediction(params: PredictLocationParamsWithCoords): Promise<PredictionResult | null> {
        const {
            truckId,
            speedKmh,
            directionDegrees,
            latitude,
            longitude,
            predictionIntervalSeconds = 60 // Default predict 1 minute ahead
        } = params;

        // Calculate distance traveled in meters
        // Speed (km/h) * (1000m / 3600s) = meters per second.
        const distanceToTravelMeters = (speedKmh * 1000 / 3600) * predictionIntervalSeconds;

        const query = `
            WITH input AS (
                -- Create the truck point in WGS84 (4326) and transform to Web Mercator (3857)
                SELECT ST_Transform(ST_SetSRID(ST_MakePoint($1, $2), 4326), 3857) AS truck_geom_3857)
               , closest_road_raw AS (
                -- Grab the road geometry AND the provinsi column directly from the road table
                SELECT r.geom, r.provinsi, i.truck_geom_3857
                FROM gis_road r,
                     input i
                ORDER BY r.geom <-> i.truck_geom_3857
                LIMIT 1
                )
               , formatted_road AS (
            SELECT ST_GeometryN(ST_Force2D(geom), 1) AS road_geom, provinsi, truck_geom_3857
            FROM closest_road_raw
                ), nearest_road AS (
            SELECT road_geom, provinsi, ST_Length(road_geom) AS road_length_meters, ST_ClosestPoint(road_geom, truck_geom_3857) AS snapped_geom, ST_LineLocatePoint(road_geom, truck_geom_3857) AS current_fraction
            FROM formatted_road
                ), movement_logic AS (
            SELECT road_geom, provinsi, road_length_meters, current_fraction, ST_Azimuth(
                ST_LineInterpolatePoint(road_geom, GREATEST(0, current_fraction - 0.001)), ST_LineInterpolatePoint(road_geom, LEAST(1, current_fraction + 0.001))
                ) AS road_azimuth_rad, RADIANS($4) AS truck_heading_rad
            FROM nearest_road
                ), prediction AS (
            SELECT road_geom, provinsi, CASE
                WHEN COS(road_azimuth_rad - truck_heading_rad) > 0
                THEN current_fraction + ($3 / road_length_meters)
                ELSE current_fraction - ($3 / road_length_meters)
                END AS target_fraction
            FROM movement_logic
                ), final_point AS (
            SELECT provinsi, ST_LineInterpolatePoint(road_geom, GREATEST(0.0, LEAST(1.0, target_fraction))) AS next_geom_3857
            FROM prediction
                )
            -- Transform back to GPS coordinates and output the province we dragged along
            SELECT ST_X(ST_Transform(next_geom_3857, 4326)) AS next_lon,
                   ST_Y(ST_Transform(next_geom_3857, 4326)) AS next_lat,
                   provinsi                                 AS next_region
            FROM final_point;
        `;

        try {
            const db = Database.getInstance();
            const pool = db.getPool();
            const values = [longitude, latitude, distanceToTravelMeters, directionDegrees];

            const res = await pool.query(query, values);

            if (res.rows.length === 0) {
                return null;
            }

            const row = res.rows[0];

            console.log("Result: ", row)

            return {
                truckId,
                predictedLongitude: row.next_lon,
                predictedLatitude: row.next_lat,
                currentRegion: row.next_region || 'UNKNOWN',
                snappedToRoad: true,
            };
        } catch (error) {
            console.error(`[Truck ${truckId}] Error predicting location:`, error);
            throw error;
        }
    }

    async generateInitialLocation(params: PredictLocationParamsWithRegion): Promise<PredictionResult> {

        const {truckId, location: region} = params;

        const query = `
            WITH random_road AS (
                -- Step 1: Filter roads by province and pick ONE completely at random
                SELECT geom, provinsi
                FROM gis_road
                WHERE UPPER(provinsi) = UPPER($1)
                ORDER BY RANDOM()
                LIMIT 1
                )
               , formatted_road AS (
            -- Step 2: Flatten the geometry (Z-dimension fix)
            SELECT ST_GeometryN(ST_Force2D(geom), 1) AS road_geom, provinsi
            FROM random_road
                ), random_point_on_line AS (
            -- Step 3: Put a point at a random percentage (0.0 to 1.0) along that specific road
            SELECT ST_LineInterpolatePoint(road_geom, RANDOM()) AS rand_geom_3857, provinsi
            FROM formatted_road
                )
            -- Step 4: Transform back to standard GPS coordinates
            SELECT ST_X(ST_Transform(rand_geom_3857, 4326)) AS longitude,
                   ST_Y(ST_Transform(rand_geom_3857, 4326)) AS latitude,
                   provinsi                                 AS region_name
            FROM random_point_on_line;
        `;

        type InitialLocationRow = {
            longitude: number;
            latitude: number;
            region_name: string;
        };

        let row: InitialLocationRow | undefined;
        try {
            const db = Database.getInstance();
            const pool = db.getPool();

            // Note: Make sure the region string exactly matches your database casing (e.g., 'SUMATERA SELATAN')
            const res = await pool.query<InitialLocationRow>(query, [region]);
            row = res.rows[0];
        } catch (error) {
            console.error(`Error generating initial location for region ${region}:`, error);
            throw error;
        }

        if (!row) {
            throw new Error(`Could not generate location. Region '${region}' might not exist in gis_road table.`);
        }

        return {
            // Since your interface requires a truckId but the method signature doesn't take one,
            truckId,
            predictedLongitude: row.longitude,
            predictedLatitude: row.latitude,
            currentRegion: row.region_name,
            snappedToRoad: true,
        };

    }

    async predictLocation(params: PredictLocationParams): Promise<PredictionResult | null> {
        const {
            truckId,
            speedKmh,
            directionDegrees,
            predictionIntervalSeconds = 60 // Default predict 1 minute ahead
        } = params;

        // Calculate distance traveled in meters
        // Speed (km/h) * (1000m / 3600s) = meters per second.
        const distanceToTravelMeters = (speedKmh * 1000 / 3600) * predictionIntervalSeconds;

        try {
            if ('latitude' in params && 'longitude' in params) {
                return this.calculatePrediction({
                    truckId,
                    latitude: params.latitude,
                    longitude: params.longitude,
                    speedKmh,
                    directionDegrees,
                    predictionIntervalSeconds
                });
            }

            if ('location' in params) {
                // For initial location generation, we can ignore speed and direction since we just need a starting point.
                return this.generateInitialLocation({
                    truckId,
                    location: params.location,
                    directionDegrees: this.generateRandomDirection(),
                    speedKmh: this.generateRandomSpeed(),
                });
            }

            return null; // If neither coordinates nor region is provided, return null or throw an error as needed.
        } catch (e) {
            console.error(`Error in predictLocation for truck ${truckId}:`, e);
            throw e;
        }
    }


}