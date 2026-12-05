import test from 'node:test';
import assert from 'node:assert/strict';
import { overview } from './pmoOverview';
import type { AnalysisData } from './types';
test('no analysis keeps metrics unknown rather than healthy zeros', () => {
 const result=overview(null); assert.equal(result.gap,null); assert.equal(result.urgent,null); assert.equal(result.shortage,null);
});
test('schedule compares the same period and excess staff cannot cancel another shortage', () => {
 const source={dashboard:{overallProgress:68,monthlyTimeline:[{month:'5월',planned:75,actual:68},{month:'6월',planned:90,actual:80}]},resourceSimulation:{bottlenecks:[{requiredCount:4,currentCount:2},{requiredCount:1,currentCount:5}]},steerCo:[{id:'medium',priority:'MEDIUM',riskWeight:99},{id:'high',priority:'HIGH',riskWeight:50},{id:'critical',priority:'CRITICAL',riskWeight:30}]} as AnalysisData;
 const result=overview(source); assert.equal(result.gap,-10); assert.equal(result.shortage,2); assert.equal(result.urgent,2); assert.deepEqual(result.agendas.map(x=>x.id),['critical','high','medium']); assert.equal(source.steerCo[0].id,'medium');
});
