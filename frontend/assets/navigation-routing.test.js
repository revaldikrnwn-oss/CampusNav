import assert from 'node:assert/strict';
import test from 'node:test';
import { findNearestNode, findShortestRoute, haversineMeters } from './navigation-routing.js';

test('computes Haversine distance in meters', () => {
  assert.ok(Math.abs(haversineMeters(
    { latitude: 0, longitude: 0 },
    { latitude: 0, longitude: 0.001 }
  ) - 111.195) < 0.1);
});

test('finds the nearest valid navigation node', () => {
  const nearest = findNearestNode([
    { id: 1, latitude: 0, longitude: 0 },
    { id: 2, latitude: 0, longitude: 0.001 }
  ], { latitude: 0, longitude: 0.0009 });

  assert.equal(nearest.node.id, 2);
  assert.ok(nearest.distanceMeters < 12);
});

test('chooses the shortest Haversine path and includes endpoint connectors', () => {
  const nodes = [
    { id: 1, latitude: 0, longitude: 0 },
    { id: 2, latitude: 0, longitude: 0.001 },
    { id: 3, latitude: 0, longitude: 0.002 },
    { id: 4, latitude: 0.001, longitude: 0 }
  ];
  const edges = [
    { from_node_id: 1, to_node_id: 2, distance_meters: 9999, is_bidirectional: 1 },
    { from_node_id: 2, to_node_id: 3, distance_meters: 9999, is_bidirectional: 1 },
    { from_node_id: 1, to_node_id: 4, distance_meters: 1, is_bidirectional: 1 },
    { from_node_id: 4, to_node_id: 3, distance_meters: 1, is_bidirectional: 1 }
  ];

  const route = findShortestRoute(
    nodes,
    edges,
    { latitude: -0.0001, longitude: 0 },
    { latitude: 0.0001, longitude: 0.002 }
  );

  assert.deepEqual(route.nodes.map((node) => node.id), [1, 2, 3]);
  assert.equal(route.coordinates.length, 5);
  assert.ok(route.distanceMeters > 222);
});

test('respects one-way edges and returns no route for disconnected nodes', () => {
  const nodes = [
    { id: 1, latitude: 0, longitude: 0 },
    { id: 2, latitude: 0, longitude: 0.001 },
    { id: 3, latitude: 0, longitude: 0.002 }
  ];
  const oneWayEdge = [{ from_node_id: 1, to_node_id: 2, is_bidirectional: 0 }];

  assert.deepEqual(findShortestRoute(
    nodes,
    oneWayEdge,
    nodes[0],
    nodes[1]
  ).nodes.map((node) => node.id), [1, 2]);

  assert.equal(findShortestRoute(
    nodes,
    oneWayEdge,
    nodes[1],
    nodes[0]
  ), null);

  assert.equal(findShortestRoute(
    nodes,
    [{ from_node_id: 1, to_node_id: 2, is_bidirectional: 1 }],
    nodes[0],
    nodes[2]
  ), null);
});
