import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '5m', target: 100 }, // 100 pharmacists
    { duration: '10m', target: 500 }, // 500 patients
    { duration: '5m', target: 0 },
  ],
};

export default function loadTest() {
  const res = http.get('https://ais-dev-y2jmyktxfuuu57q2iyr5bc-152637699957.europe-west1.run.app');
  check(res, { 'status was 200': (r) => r.status === 200 });
  sleep(1);
}
