import Database from "../lib/db";
import {z} from "zod";

export const predictLocationParamsSchema = z.object({
    truckId: z.string(),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    speedKmh: z.number().min(0),
    directionDegrees: z.number().min(0).max(360),
    predictionIntervalSeconds: z.number().min(1).max(3600).optional(), // 1 second to 1 hour
})

export type PredictLocationParams = z.infer<typeof predictLocationParamsSchema>


export interface PredictionResult {
    truckId: string;
    predictedLatitude: number;
    predictedLongitude: number;
    currentRegion: string;
    snappedToRoad: boolean;
}

export interface TruckLocationPredictor {
    predictLocation(params: PredictLocationParams): Promise<PredictionResult | null>;
}

export class MockTruckLocationPredictor implements TruckLocationPredictor {
    async predictLocation(params: PredictLocationParams): Promise<PredictionResult | null> {
        const {
            truckId,
            latitude,
            longitude,
            speedKmh,
            directionDegrees,
            predictionIntervalSeconds = 60 // Default predict 1 minute ahead
        } = params;

        // Calculate distance traveled in meters
        // Speed (km/h) * (1000m / 3600s) = meters per second.
        const distanceToTravelMeters = (speedKmh * 1000 / 3600) * predictionIntervalSeconds;

        const query = `
            WITH input AS (
                -- Create the truck point in WGS84 (4326) and transform to Web Mercator (3857) for accurate distance math
                SELECT ST_Transform(ST_SetSRID(ST_MakePoint($1, $2), 4326), 3857) AS truck_geom_3857),
                 closest_road_raw AS (
                     -- Step 1: Find the absolute closest raw road segment using the KNN index
                     SELECT r.geom, i.truck_geom_3857
                     FROM gis_road r,
                          input i
                     ORDER BY r.geom <-> i.truck_geom_3857 -- FIXED: Removed spaces from KNN operator
                LIMIT 1
                ), formatted_road AS (
            -- Step 2: Strip the Z dimension and convert MultiLineString to a standard LineString
            SELECT
                ST_GeometryN(ST_Force2D(geom), 1) AS road_geom, truck_geom_3857
            FROM closest_road_raw
                ), nearest_road AS (
            -- Step 3: Now run the linear referencing math on the clean LineString
            SELECT
                road_geom, ST_Length(road_geom) AS road_length_meters, ST_ClosestPoint(road_geom, truck_geom_3857) AS snapped_geom, ST_LineLocatePoint(road_geom, truck_geom_3857) AS current_fraction
            FROM formatted_road
                ), movement_logic AS (
            -- Step 4: Figure out if the truck is moving forward or backward along the line
            SELECT
                road_geom, road_length_meters, current_fraction,
                -- Get the compass direction (azimuth) of the road at the truck's location
                ST_Azimuth(
                ST_LineInterpolatePoint(road_geom, GREATEST(0, current_fraction - 0.001)), ST_LineInterpolatePoint(road_geom, LEAST(1, current_fraction + 0.001))
                ) AS road_azimuth_rad, RADIANS($4) AS truck_heading_rad
            FROM nearest_road
                ), prediction AS (
            -- Step 5: Calculate the new position fraction on the road
            SELECT
                road_geom,
                -- We use Cosine to compare the road direction vs truck heading. 
                -- If > 0, they are roughly going the same way (+ fraction). Else, opposite way (- fraction).
                CASE
                WHEN COS(road_azimuth_rad - truck_heading_rad) > 0
                THEN current_fraction + ($3 / road_length_meters)
                ELSE current_fraction - ($3 / road_length_meters)
                END AS target_fraction
            FROM movement_logic
                ), final_point AS (
            -- Step 6: Interpolate the final point. GREATEST/LEAST clamps it so it doesn't shoot off the end of the road
            SELECT
                ST_LineInterpolatePoint(road_geom, GREATEST(0.0, LEAST(1.0, target_fraction))) AS next_geom_3857
            FROM prediction
                ), output_coords AS (
            -- Step 7: Transform back to GPS coordinates
            SELECT
                ST_Transform(next_geom_3857, 4326) as next_geom_4326, ST_X(ST_Transform(next_geom_3857, 4326)) AS next_lon, ST_Y(ST_Transform(next_geom_3857, 4326)) AS next_lat
            FROM final_point
                )
            -- Step 8: Final Select with Spatial Join to find the Region
            SELECT o.next_lon,
                   o.next_lat,
                   (SELECT "PROVINSI" FROM gis_region rg WHERE ST_Intersects(rg.geom, o.next_geom_4326) LIMIT 1) AS next_region
            FROM output_coords o;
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


}