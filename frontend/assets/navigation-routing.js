const EARTH_RADIUS_METERS = 6371000;

function coordinatesOf(point) {
  const latitude = Number(point?.latitude ?? point?.lat);
  const longitude = Number(point?.longitude ?? point?.lng);
  return Number.isFinite(latitude) && latitude >= -90 && latitude <= 90
    && Number.isFinite(longitude) && longitude >= -180 && longitude <= 180
    ? { latitude, longitude }
    : null;
}

export function haversineMeters(firstPoint, secondPoint) {
  const first = coordinatesOf(firstPoint);
  const second = coordinatesOf(secondPoint);
  if (!first || !second) return Infinity;

  const toRadians = (degrees) => degrees * Math.PI / 180;
  const latitudeDelta = toRadians(second.latitude - first.latitude);
  const longitudeDelta = toRadians(second.longitude - first.longitude);
  const haversine = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(toRadians(first.latitude))
      * Math.cos(toRadians(second.latitude))
      * Math.sin(longitudeDelta / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(Math.min(1, haversine)));
}

export function findNearestNode(nodes, point) {
  let nearest = null;
  let nearestDistance = Infinity;

  nodes.forEach((node) => {
    const distance = haversineMeters(point, node);
    if (distance < nearestDistance) {
      nearest = node;
      nearestDistance = distance;
    }
  });

  return nearest ? { node: nearest, distanceMeters: nearestDistance } : null;
}

export function findShortestRoute(nodes, edges, originPoint, destinationPoint) {
  const origin = coordinatesOf(originPoint);
  const destination = coordinatesOf(destinationPoint);
  if (!origin || !destination || !Array.isArray(nodes) || !Array.isArray(edges)) return null;

  const validNodes = nodes.filter((node) =>
    node && node.id !== null && node.id !== undefined && coordinatesOf(node)
  );
  const nodesById = new Map(validNodes.map((node) => [String(node.id), node]));
  if (!nodesById.size) return null;

  const start = findNearestNode(validNodes, origin);
  const finish = findNearestNode(validNodes, destination);
  if (!start || !finish) return null;

  const adjacency = new Map(Array.from(nodesById.keys(), (id) => [id, []]));
  edges.forEach((edge) => {
    const fromId = String(edge?.from_node_id);
    const toId = String(edge?.to_node_id);
    const fromNode = nodesById.get(fromId);
    const toNode = nodesById.get(toId);
    if (!fromNode || !toNode) return;

    const weight = haversineMeters(fromNode, toNode);
    if (!Number.isFinite(weight)) return;
    adjacency.get(fromId).push({ id: toId, weight });
    if (Number(edge.is_bidirectional) === 1 || edge.is_bidirectional === true) {
      adjacency.get(toId).push({ id: fromId, weight });
    }
  });

  const distances = new Map(Array.from(nodesById.keys(), (id) => [id, Infinity]));
  const previous = new Map();
  const unvisited = new Set(nodesById.keys());
  const startId = String(start.node.id);
  const finishId = String(finish.node.id);
  distances.set(startId, 0);

  while (unvisited.size) {
    let currentId = null;
    let currentDistance = Infinity;
    unvisited.forEach((id) => {
      const distance = distances.get(id);
      if (distance < currentDistance) {
        currentId = id;
        currentDistance = distance;
      }
    });

    if (currentId === null) break;
    unvisited.delete(currentId);
    if (currentId === finishId) break;

    adjacency.get(currentId).forEach(({ id, weight }) => {
      if (!unvisited.has(id)) return;
      const candidateDistance = currentDistance + weight;
      if (candidateDistance < distances.get(id)) {
        distances.set(id, candidateDistance);
        previous.set(id, currentId);
      }
    });
  }

  const graphDistance = distances.get(finishId);
  if (!Number.isFinite(graphDistance)) return null;

  const nodeIds = [];
  for (let id = finishId; id !== undefined; id = previous.get(id)) {
    nodeIds.unshift(id);
    if (id === startId) break;
  }
  if (nodeIds[0] !== startId) return null;

  const routeNodes = nodeIds.map((id) => nodesById.get(id));
  const distanceMeters = start.distanceMeters + graphDistance
    + haversineMeters(finish.node, destination);

  return {
    nodes: routeNodes,
    coordinates: [
      [origin.latitude, origin.longitude],
      ...routeNodes.map((node) => {
        const point = coordinatesOf(node);
        return [point.latitude, point.longitude];
      }),
      [destination.latitude, destination.longitude]
    ],
    distanceMeters
  };
}
