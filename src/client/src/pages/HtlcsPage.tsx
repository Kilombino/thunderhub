import { GridWrapper } from '../components/gridWrapper/GridWrapper';
import { PendingHtlcs } from '../views/htlcs/PendingHtlcs';

const HtlcsPage = () => (
  <GridWrapper centerContent={false}>
    <PendingHtlcs />
  </GridWrapper>
);

export default HtlcsPage;
